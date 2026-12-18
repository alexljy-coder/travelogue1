import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '@/types/database';
import {z} from 'zod';
import {coordinatesInput,type CoordinateValues} from './model';
export const coordinateChange=z.object({id:z.uuid(),coordinates:coordinatesInput,expected:coordinatesInput,replace:z.boolean().default(false)});
export type CoordinateChange=z.infer<typeof coordinateChange>;
export type CoordinateResult={id:string;coordinates?:CoordinateValues;error?:string};
// Called only after authentication. RPC retains invoker RLS, locks the row and
// compares the approved snapshot before altering only its coordinate columns.
export async function persistCityCoordinates(client:SupabaseClient<Database>,change:CoordinateChange):Promise<CoordinateResult>{
 try{
  const {coordinates:c,expected:e}=coordinateChange.parse(change);
  const {error}=await client.rpc('admin_set_city_coordinates',{p_id:change.id,p_latitude:c.latitude,p_longitude:c.longitude,p_source:c.coordinate_source,p_geonames_id:c.geonames_id,p_expected_latitude:e.latitude,p_expected_longitude:e.longitude,p_expected_source:e.coordinate_source,p_expected_geonames_id:e.geonames_id,p_replace:change.replace});
  if(error){const known=['City unavailable. Reload before retrying.','City coordinates changed. Reload and review again.','Explicit approval is required to replace existing coordinates.'];return {id:change.id,error:known.includes(error.message)?error.message:'Unable to save coordinates. Reload and review before retrying.'};}
  const {data,error:readError}=await client.from('cities').select('latitude,longitude,coordinate_source,geonames_id').eq('id',change.id).single();
  if(readError||!data)return {id:change.id,error:'Save could not be confirmed. Reload before retrying.'};
  const parsed=coordinatesInput.safeParse(data);
  return parsed.success?{id:change.id,coordinates:parsed.data}:{id:change.id,error:'Saved values could not be confirmed. Reload.'};
 }catch{return {id:change.id,error:'Invalid coordinates or unconfirmed save. Enter both valid coordinates and reload before retrying.'};}
}
