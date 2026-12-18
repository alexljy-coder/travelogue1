import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '@/types/database';
import {summarizeMap,type MapDestination} from '@/lib/maps/model';
export const mapProjection='id,name,slug,country_id,latitude,longitude,countries!inner(id,name,code),photos!photos_city_id_fkey!inner(id)' as const;
export const MAP_BATCH_SIZE=500;
// Use the same explicit-column, anonymous-RLS eligibility join as World Grid.
// PostgREST expands an EMPTY embed to photos.*, which column-only grants deny.
// Read at most one already-public Photo ID per City as a witness; discard it
// below. No Photo ID/metadata/image or private coordinate reaches the payload.
export async function queryWorldMap(client:SupabaseClient<Database>){
 const destinations:MapDestination[]=[];
 for(let offset=0;;offset+=MAP_BATCH_SIZE){
  const {data,error}=await client.from('cities').select(mapProjection).eq('photos.context','travel').eq('photos.status','published')
   .limit(1,{referencedTable:'photos'}).order('id').range(offset,offset+MAP_BATCH_SIZE-1);
  if(error||!data)throw new Error('World map destinations unavailable.',{cause:error});
  for(const city of data){if(!city.countries)continue;
   destinations.push({id:city.id,name:city.name,countryId:city.countries.id,countryName:city.countries.name,countryCode:city.countries.code,latitude:city.latitude,longitude:city.longitude,url:city.countries.code==='SG'?'/singapore':`/world/${city.countries.code.toLowerCase()}/${city.slug}`});
  }
  if(data.length<MAP_BATCH_SIZE)return summarizeMap(destinations);
 }
}
