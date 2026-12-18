-- Existing nullable numeric coordinates and range/pair constraints are retained.
-- No existing coordinates, City identities or Photo relationships are changed.
begin;
alter table public.cities
  add column coordinate_source text check (coordinate_source in ('manual','geonames')),
  add column geonames_id bigint check (geonames_id > 0 and geonames_id <= 9007199254740991),
  add constraint city_coordinate_provenance check (
    (latitude is not null or (coordinate_source is null and geonames_id is null))
    and (coordinate_source is distinct from 'geonames' or geonames_id is not null)
    and (geonames_id is null or coordinate_source is not distinct from 'geonames')
  );
-- Preserve old callers via additional defaulted arguments; replace rather than
-- leave ambiguous PostgREST overloads. RESTRICT makes unexpected dependencies fail.
drop function public.admin_create_city(text,text,uuid,text,text,text,numeric,numeric);
create function public.admin_create_city(
  p_name text, p_slug text, p_country_id uuid default null,
  p_country_name text default null, p_country_code text default null,
  p_country_slug text default null, p_latitude numeric default null, p_longitude numeric default null,
  p_coordinate_source text default null,p_geonames_id bigint default null
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_country uuid; v_city uuid; v_existing_name text;
begin
  if not public.is_admin() then raise insufficient_privilege using message = 'Administrator access required.'; end if;
  if p_country_id is not null then
    select id into v_country from public.countries where id = p_country_id;
    if not found then raise exception 'Select an existing Country.'; end if;
  else
    if exists(select 1 from public.countries where lower(btrim(name))=lower(btrim(p_country_name)) and code<>upper(btrim(p_country_code))) then
      raise exception 'This Country name already exists. Select the existing Country.';
    end if;
    -- Unique code/slug arbitrate concurrent creation. Never overwrite an existing identity.
    insert into public.countries(name,code,slug)
      values (btrim(p_country_name),upper(btrim(p_country_code)),p_country_slug)
      on conflict(code) do nothing returning id into v_country;
    if v_country is null then
      select id,name into v_country,v_existing_name from public.countries where code = upper(btrim(p_country_code));
      if lower(btrim(v_existing_name)) is distinct from lower(btrim(p_country_name)) then
        raise exception 'This Country code already exists. Select the existing Country.';
      end if;
    end if;
  end if;
  insert into public.cities(country_id,name,slug,latitude,longitude,coordinate_source,geonames_id)
    values (v_country,btrim(p_name),p_slug,p_latitude,p_longitude,case when p_latitude is null then null else coalesce(p_coordinate_source,'manual') end,p_geonames_id)
    on conflict(country_id,slug) do nothing returning id into v_city;
  if v_city is null then
    select id,name into v_city,v_existing_name from public.cities where country_id=v_country and slug=p_slug;
    if lower(btrim(v_existing_name)) is distinct from lower(btrim(p_name)) then
      raise exception 'This City URL name already exists. Select the existing City or use another URL name.';
    end if;
    -- Reuse exact identities, but never silently overwrite existing coordinates.
  end if;
  return v_city;
end;
$$;


revoke all on function public.admin_create_city(text,text,uuid,text,text,text,numeric,numeric,text,bigint) from public,anon,authenticated;
grant execute on function public.admin_create_city(text,text,uuid,text,text,text,numeric,numeric,text,bigint) to authenticated;

create function public.admin_set_city_coordinates(
 p_id uuid,p_latitude numeric,p_longitude numeric,p_source text,p_geonames_id bigint,
 p_expected_latitude numeric,p_expected_longitude numeric,p_expected_source text,p_expected_geonames_id bigint,
 p_replace boolean default false
) returns void language plpgsql security invoker set search_path='' as $$
declare v public.cities;
begin
 if not public.is_admin() then raise insufficient_privilege; end if;
 select * into v from public.cities where id=p_id for update;
 if not found then raise exception 'City unavailable. Reload before retrying.'; end if;
 if v.latitude is distinct from p_expected_latitude or v.longitude is distinct from p_expected_longitude
   or v.coordinate_source is distinct from p_expected_source or v.geonames_id is distinct from p_expected_geonames_id then
   raise exception 'City coordinates changed. Reload and review again.';
 end if;
 if v.latitude is not null and not coalesce(p_replace,false) then
   raise exception 'Explicit approval is required to replace existing coordinates.';
 end if;
 update public.cities set latitude=p_latitude,longitude=p_longitude,coordinate_source=p_source,geonames_id=p_geonames_id where id=p_id;
end; $$;
revoke all on function public.admin_set_city_coordinates(uuid,numeric,numeric,text,bigint,numeric,numeric,text,bigint,boolean) from public,anon,authenticated;
grant execute on function public.admin_set_city_coordinates(uuid,numeric,numeric,text,bigint,numeric,numeric,text,bigint,boolean) to authenticated;
commit;
