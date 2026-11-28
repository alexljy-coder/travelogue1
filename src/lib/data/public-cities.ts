import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { archivePhotos, attachContexts, PAGE_SIZE, type PublicPhoto } from './public-photos';
import { validSlug } from './public-places';

type Client = SupabaseClient<Database>;
type Collection = Database['public']['Functions']['public_city_collections']['Returns'][number];
export const cityUrl = (city: Collection) => `/world/${city.country_code.toLowerCase()}/${city.city_slug}`;
function contextualize(photo: PublicPhoto, city: Collection) {
  return { ...photo, place: { city: city.city_name, country: city.country_name, country_code: city.country_code, trip: null, location: null } };
}
async function collections(client: Client, args: Database['public']['Functions']['public_city_collections']['Args']) {
  const {data,error} = await client.rpc('public_city_collections',args);
  if(error) throw new Error('City collections unavailable.', {cause:error});
  return data ?? [];
}
export async function queryCityIndex(client: Client,page: number) {
  const rows=await collections(client,{p_offset:(page-1)*PAGE_SIZE});
  const selected=rows.slice(0,PAGE_SIZE);
  if(!selected.length) return {cities:[],hasNext:false};
  const {data,error}=await archivePhotos(client).in('id',selected.map(city=>city.photo_id));
  if(error) throw new Error('City covers unavailable.',{cause:error});
  const covers=new Map(data.map(photo=>[photo.id,photo]));
  return {cities:selected.flatMap(city=>{
    const photo=covers.get(city.photo_id);
    return photo?.city_id===city.city_id ? [{...city,cover:contextualize(photo,city)}] : [];
  }),hasNext:rows.length>PAGE_SIZE};
}
export async function queryPublicCity(client:Client,code:string,slug:string){
  if(!/^[a-z]{2}$/i.test(code)||!validSlug(slug))return null;
  const [city]=await collections(client,{p_country_code:code.toUpperCase(),p_city_slug:slug});
  return city??null;
}
export async function queryCityGallery(client: Client,code: string,slug: string,page: number) {
  const city=await queryPublicCity(client,code,slug);
  if(!city)return null;
  const [hero,gallery]=await Promise.all([
    archivePhotos(client).eq('city_id',city.city_id).eq('id',city.photo_id).maybeSingle(),
    archivePhotos(client).eq('city_id',city.city_id).neq('id',city.photo_id).range((page-1)*PAGE_SIZE,page*PAGE_SIZE),
  ]);
  if(hero.error || gallery.error) throw new Error('City gallery unavailable.',{cause:hero.error??gallery.error});
  if(!hero.data) return null; // Publication changed between reads.
  return {city,hero:contextualize(hero.data,city),photos:gallery.data.slice(0,PAGE_SIZE).map(photo=>contextualize(photo,city)),hasNext:gallery.data.length>PAGE_SIZE};
}

export async function queryDirectoryFeatures(client: Client) {
  const {data,error}=await archivePhotos(client).eq('classification','nice').eq('featured',true).limit(2);
  if(error) throw new Error('Featured photographs unavailable.',{cause:error});
  return attachContexts(client,data,false);
}
