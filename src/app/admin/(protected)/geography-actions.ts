'use server';
import {z} from 'zod';
import {revalidatePath} from 'next/cache';
import {requireAdmin} from '@/lib/auth/require-admin';
import {lookupDestination,geographicalCandidate} from '@/lib/geography/server';
import {lookupInput,type GeoLookup} from '@/lib/geography/model';
import {coordinateChange,persistCityCoordinates,type CoordinateResult} from '@/lib/geography/persistence';

export async function lookupCityDestination(input:unknown):Promise<{result?:GeoLookup;error?:string}>{
 await requireAdmin();
 const parsed=lookupInput.safeParse(input);if(!parsed.success)return {error:'Enter a destination name and two-letter Country code.'};
 try{return {result:await lookupDestination(parsed.data)};}catch{return {error:'Geographical lookup is unavailable. Enter coordinates manually or continue without them.'};}
}
export async function saveCityCoordinateChanges(input:unknown):Promise<CoordinateResult[]>{
 const {client}=await requireAdmin();
 const changes=z.array(coordinateChange).min(1).max(50).refine(rows=>new Set(rows.map(r=>r.id)).size===rows.length).parse(input);
 const {data:cities,error}=await client.from('cities').select('id,country_id').in('id',changes.map(c=>c.id));
 if(error||!cities)return changes.map(row=>({id:row.id,error:'Unable to verify Destinations. Reload before retrying.'}));
 const {data:countries,error:countryError}=await client.from('countries').select('id,code').in('id',[...new Set(cities.map(c=>c.country_id))]);
 if(countryError||!countries)return changes.map(row=>({id:row.id,error:'Unable to verify countries. Reload before retrying.'}));
 const results:CoordinateResult[]=[];
 for(const change of changes){
  try{
   const city=cities.find(c=>c.id===change.id),country=countries.find(c=>c.id===city?.country_id);
   if(!city||!country)throw new Error('Destination unavailable. Reload before retrying.');
   const c=change.coordinates;
   if(c.coordinate_source==='geonames'){
    const candidate=await geographicalCandidate(c.geonames_id!,country.code);
    if(!candidate||candidate.latitude!==c.latitude||candidate.longitude!==c.longitude)throw new Error('Suggestion unavailable or country mismatch. Look up again or enter manual coordinates.');
   }
   results.push(await persistCityCoordinates(client,change));
  }catch(error){results.push({id:change.id,error:error instanceof Error?error.message:'Unable to verify coordinates. Try manual coordinates.'});}
 }
 revalidatePath('/admin/cities');
 return results;
}

export type CityLookupReview={id:string;name:string;country_name:string;country_code:string;coordinates:import('@/lib/geography/model').CoordinateValues;result?:GeoLookup;error?:string};
export async function lookupExistingCities(input:unknown):Promise<CityLookupReview[]>{
 const {client}=await requireAdmin();
 const {ids,includeAssigned}=z.object({ids:z.array(z.uuid()).min(1).max(50),includeAssigned:z.boolean().default(false)}).parse(input);
 const {data,error}=await client.from('cities').select('id,name,latitude,longitude,coordinate_source,geonames_id,countries(name,code)').in('id',[...new Set(ids)]);
 if(error||!data)throw new Error('Unable to read Destinations. Reload before retrying.');
 const reviews:CityLookupReview[]=[];
 for(const city of data){
  const row:CityLookupReview={id:city.id,name:city.name,country_name:city.countries?.name??'',country_code:city.countries?.code??'',coordinates:{latitude:city.latitude,longitude:city.longitude,coordinate_source:city.coordinate_source as 'manual'|'geonames'|null,geonames_id:city.geonames_id}};
  if(city.latitude!==null&&!includeAssigned){reviews.push({...row,error:'Coordinates already assigned. Use individual lookup to review a replacement.'});continue;}
  try{reviews.push({...row,result:await lookupDestination({name:city.name,countryCode:row.country_code})});}
  catch{reviews.push({...row,error:'Lookup unavailable. Leave unchanged or use manual coordinates.'});}
 }
 return reviews;
}
