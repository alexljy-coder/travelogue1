import {readFile} from 'node:fs/promises';
import {gunzip} from 'node:zlib';
import {promisify} from 'node:util';
import path from 'node:path';
import type {GeoCandidate} from './model';
import {coordinatesInput,lookupInput,lookupResult,lookupAliases,normalizePlace} from './model';
import manifest from '../../../data/geography/manifest.json';
const unzip=promisify(gunzip);
type CountryIndex={names:Map<string,GeoCandidate[]>;ids:Map<number,GeoCandidate>};
const cache=new Map<string,Promise<CountryIndex>>();
export const geographyVersion=manifest.generatedAt;
export async function countryIndex(code:string):Promise<CountryIndex>{
 if(!/^[A-Z]{2}$/.test(code))throw new Error('Invalid country code.');
 if(!manifest.countries.some(entry=>entry.country===code))return {names:new Map(),ids:new Map()};
 const cached=cache.get(code);if(cached){cache.delete(code);cache.set(code,cached);return cached;}
 const task=(async()=>{
  const bytes=await readFile(path.join(process.cwd(),'data','geography',code+'.json.gz'));
  const rows=JSON.parse((await unzip(bytes)).toString('utf8')) as GeoCandidate[];
  const names=new Map<string,GeoCandidate[]>(),ids=new Map<number,GeoCandidate>();
  for(const row of rows){ids.set(row.id,row);for(const key of new Set(lookupAliases(row).map(normalizePlace))){const found=names.get(key)??[];found.push(row);names.set(key,found);}}
  return {names,ids};
 })();
 cache.set(code,task);
 // Bound both count and source JSON weight as natural-feature shards grow.
 // A country larger than the budget may occupy the cache alone; it remains
 // available for lookup rather than being repeatedly parsed on every request.
 const weight=()=>[...cache.keys()].reduce((total,key)=>total+(manifest.countries.find(row=>row.country===key)?.jsonBytes??0),0);
 while(cache.size>1&&(cache.size>8||weight()>64*1024*1024))cache.delete(cache.keys().next().value!);
 try{return await task;}catch(error){cache.delete(code);throw error;}
}
export async function lookupDestination(input:unknown){const {name,countryCode}=lookupInput.parse(input);const index=await countryIndex(countryCode);return lookupResult(index.names.get(normalizePlace(name))??[],geographyVersion);}
export async function geographicalCandidate(id:number,code:string){return (await countryIndex(code)).ids.get(id);}

export async function validateGeographicalCoordinates(input:unknown,code:string){
 const coordinates=coordinatesInput.parse(input);
 if(coordinates.coordinate_source==='geonames'){
  const candidate=await geographicalCandidate(coordinates.geonames_id!,code);
  if(!candidate||candidate.latitude!==coordinates.latitude||candidate.longitude!==coordinates.longitude)throw new Error('The geographical suggestion no longer matches. Look it up again or enter manual coordinates.');
 }
 return coordinates;
}
