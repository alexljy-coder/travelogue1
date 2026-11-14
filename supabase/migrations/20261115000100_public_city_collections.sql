begin;
create index photos_city_public_cover_idx
on public.photos(city_id,featured desc,(classification='nice') desc,editorial_order,captured_at desc nulls last,created_at desc,id)
where context='travel' and status='published';

-- Invoker privileges preserve Photo, City, and Country RLS.
create function public.public_city_collections(p_offset integer default 0,p_country_code text default null,p_city_slug text default null)
returns table(city_id uuid,city_name text,city_slug text,country_name text,country_code text,photo_id uuid)
language sql stable security invoker set search_path='' as $$
 select c.id,c.name,c.slug,k.name,k.code,p.id
 from public.cities c join public.countries k on k.id=c.country_id
 cross join lateral (
   select x.id from public.photos x
   where x.city_id=c.id and x.context='travel' and x.status='published'
   order by x.featured desc,(x.classification='nice') desc,x.editorial_order,x.captured_at desc nulls last,x.created_at desc,x.id
   limit 1
 ) p
 where (p_country_code is null or k.code=p_country_code)
   and (p_city_slug is null or c.slug=p_city_slug)
 order by k.name,c.name,k.code,c.slug,c.id
 limit 25 offset greatest(0,least(coalesce(p_offset,0),2400000));
$$;
revoke all on function public.public_city_collections(integer,text,text) from public,anon,authenticated;
grant execute on function public.public_city_collections(integer,text,text) to anon,authenticated;
notify pgrst,'reload schema';
commit;
