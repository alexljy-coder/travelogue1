begin;
alter table public.photos add column city_id uuid references public.cities(id) on delete restrict;
alter table public.import_items add column city_id uuid references public.cities(id) on delete restrict;
alter table public.import_items add constraint import_city_context check (city_id is null or context='travel');
alter table public.photos add constraint photo_city_context check (city_id is null or context='travel');
update public.photos p set city_id=l.city_id from public.locations l where p.context='travel' and p.location_id=l.id;
-- Leave unresolved geography private rather than inventing a city.
update public.photos set status='draft',featured=false
where context='travel' and status='published' and city_id is null;
alter table public.photos drop constraint photo_publish_assignment;
alter table public.photos add constraint photo_publish_assignment check (status<>'published' or
  (context='travel' and city_id is not null) or (context='hotel' and hotel_id is not null));
drop trigger home_photo_assignment on public.photos;
drop trigger home_location_geography on public.locations;
drop trigger home_city_geography on public.cities;
drop trigger home_country_geography on public.countries;
drop function public.guard_home_assignment();
drop function public.guard_home_geography();
create index photos_city_idx on public.photos(city_id) where city_id is not null;
create index import_items_city_idx on public.import_items(city_id) where city_id is not null;
grant select(city_id) on public.photos to anon;
drop policy public_read on public.photos;
create policy public_read on public.photos for select to anon using (
  status='published' and processing_status='ready' and (
    (context='travel' and city_id is not null and (
      (location_id is null and trip_id is null) or
      (exists(select 1 from public.locations l where l.id=photos.location_id)
       and (trip_id is null or exists(select 1 from public.trips t where t.id=photos.trip_id)))))
    or (context='hotel' and exists(select 1 from public.hotels h where h.id=photos.hotel_id))));
-- Preserve the old Singapore-only visibility of legacy trip-less records.
-- Do this once before committing the relaxed policy; no storage objects change.
update public.photos p set status='draft',featured=false
where p.context='travel' and p.status='published' and p.trip_id is null and p.location_id is not null
  and not exists(select 1 from public.locations l where l.id=p.location_id and public.city_is_singapore(l.city_id));
drop policy public_read on public.cities;
create policy public_read on public.cities for select to anon using (
  exists(select 1 from public.locations l where l.city_id=cities.id)
  or exists(select 1 from public.hotels h where h.city_id=cities.id)
  or exists(select 1 from public.trip_cities tc where tc.city_id=cities.id)
  or exists(select 1 from public.photos p where p.city_id=cities.id));
create function public.admin_reserve_city_photo_import(p_id uuid,p_batch_id uuid,p_filename text,p_hash text,p_size bigint,p_classification text,p_city_id uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_id uuid; v_new boolean; v public.import_items;
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  perform id from public.cities where id=p_city_id for key share;
  if not found then raise exception 'Select an existing City.'; end if;
  perform id from public.import_batches where id=p_batch_id for update;
  select not exists(select 1 from public.import_items where id=p_id) into v_new;
  v_id:=public.admin_reserve_photo_import(p_id,p_batch_id,p_filename,p_hash,p_size,p_classification);
  select * into v from public.import_items where id=v_id for update;
  if exists(select 1 from public.photos where id=v_id) then
    if exists(select 1 from public.photos where id=v_id and (context<>'travel' or city_id is distinct from p_city_id)) then
      raise exception 'These bytes already belong to another City or context. Edit the existing Photo instead.';
    end if;
  elsif v_id=p_id and v_new and v.context='travel' and v.city_id is null then
    update public.import_items set city_id=p_city_id where id=v_id;
  elsif v.context<>'travel' or v.city_id is distinct from p_city_id then
    raise exception 'These bytes already belong to another City or context. Edit the existing Photo instead.';
  end if;
  return v_id;
end; $$;
revoke all on function public.admin_reserve_city_photo_import(uuid,uuid,text,text,bigint,text,uuid) from public,anon,authenticated;
grant execute on function public.admin_reserve_city_photo_import(uuid,uuid,text,text,bigint,text,uuid) to authenticated;
create or replace function public.admin_finalize_photo_import(p_id uuid,p_token uuid,p_metadata jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v public.import_items;
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  select * into v from public.import_items where id=p_id for update;
  if not found then raise exception 'Import item not found.'; end if;
  if v.state='complete' and exists(select 1 from public.photos where id=p_id) then return p_id; end if;
  if v.state<>'processing' or v.claim_token is distinct from p_token or v.lease_until<=now() then raise exception 'Import operation expired.'; end if;
  insert into public.photos(id,filename,storage_key,file_hash,width,height,file_size,classification,context,hotel_id,city_id,derivative_profile,processing_status,import_batch_id,
    captured_at,captured_at_offset_minutes,latitude,longitude,camera_make,camera_model,lens,focal_length,aperture,shutter_speed,iso)
  values(v.id,v.filename,v.id::text||'/',v.file_hash,(p_metadata->>'width')::integer,(p_metadata->>'height')::integer,v.file_size,v.classification,v.context,v.hotel_id,v.city_id,coalesce((p_metadata->>'derivative_profile')::smallint,1),'ready',v.import_batch_id,
    (p_metadata->>'captured_at')::timestamp,(p_metadata->>'captured_at_offset_minutes')::smallint,(p_metadata->>'latitude')::numeric,(p_metadata->>'longitude')::numeric,
    p_metadata->>'camera_make',p_metadata->>'camera_model',p_metadata->>'lens',(p_metadata->>'focal_length')::numeric,(p_metadata->>'aperture')::numeric,p_metadata->>'shutter_speed',(p_metadata->>'iso')::integer);
  update public.import_items set state='complete',hotel_id=null,city_id=null,multipart_id=null,claim_token=null,lease_until=null,error=null where id=p_id;
  update public.import_batches set imported=(select count(*) from public.import_items where import_batch_id=v.import_batch_id and state in ('complete','deleted')) where id=v.import_batch_id;
  return p_id;
end; $$;

create or replace function public.admin_finish_photo_delete(p_id uuid,p_token uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  perform id from public.import_items where id=p_id and state='deleting' and claim_token=p_token and lease_until>now() for update;
  if not found then raise exception 'Delete operation expired. Retry deletion.'; end if;
  delete from public.photos where id=p_id;
  update public.import_items set state='deleted',hotel_id=null,city_id=null,multipart_id=null,claim_token=null,lease_until=null,error=null where id=p_id;
end; $$;

notify pgrst,'reload schema';
commit;
