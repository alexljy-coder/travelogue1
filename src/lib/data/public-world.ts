import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import type { PhotographPhoto } from '@/components/public/photograph';
import { PAGE_SIZE } from './public-photos';

// Per-parent embedded limit: at most four candidates per city, not all photographs.
export const WORLD_COVER_LIMIT=4;
export const worldProjection='id,name,slug,countries!inner(code,name),photos!photos_city_id_fkey!inner(id,width,height,derivative_profile,classification,featured,caption)' as const;
export async function queryWorldIndex(client:SupabaseClient<Database>,page:number){
  const {data,error}=await client.from('cities').select(worldProjection)
    .neq('countries.code','SG').eq('photos.context','travel').eq('photos.status','published')
    .order('name').order('id')
    .order('featured',{referencedTable:'photos',ascending:false})
    .order('classification',{referencedTable:'photos'})
    .order('editorial_order',{referencedTable:'photos',nullsFirst:false})
    .order('captured_at',{referencedTable:'photos',ascending:false,nullsFirst:false})
    .order('created_at',{referencedTable:'photos',ascending:false})
    .order('id',{referencedTable:'photos'})
    .limit(WORLD_COVER_LIMIT,{referencedTable:'photos'})
    .range((page-1)*PAGE_SIZE,page*PAGE_SIZE);
  if(error)throw new Error('World collections unavailable.',{cause:error});
  return {cities:data.slice(0,PAGE_SIZE).flatMap(city=>{
    if(!city.photos.length||!city.countries||city.countries.code==='SG')return [];
    const featured=city.photos.filter(photo=>photo.featured);
    const selected=featured.length?featured:city.photos.slice(0,1);
    const covers:(PhotographPhoto & {featured:boolean;classification:string})[]=selected.map(photo=>({...photo,place:{city:city.name,country:city.countries.name,location:null,trip:null}}));
    return [{id:city.id,name:city.name,country:city.countries.name,slug:city.slug,countryCode:city.countries.code,covers}];
  }),hasNext:data.length>PAGE_SIZE};
}
