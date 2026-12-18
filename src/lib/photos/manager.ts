import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { savePhotoEdit, photoEditProjection, type PhotoEditSnapshot } from './edit';

export const managerProjection = `${photoEditProjection},filename,width,height,processing_status,created_at,captured_at` as const;
export type ManagerPhoto = PhotoEditSnapshot & Pick<Database['public']['Tables']['photos']['Row'], 'filename'|'width'|'height'|'processing_status'|'created_at'|'captured_at'>;
export const managerPatch = z.object({
  status: z.enum(['draft','published']).optional(), classification: z.enum(['nice','record']).optional(),
  featured: z.boolean().optional(), city_id: z.union([z.uuid(),z.null()]).optional(), caption: z.string().max(2000).optional(),
}).strict().refine(value=>Object.keys(value).length>0,'Choose a change.');
export const managerRequest = z.object({ids:z.array(z.uuid()).min(1).max(100).refine(ids=>new Set(ids).size===ids.length),patch:managerPatch});
export type ManagerPatch = z.infer<typeof managerPatch>;
export type ManagerResult = {id:string;photo:PhotoEditSnapshot|null;error?:string};

// Called after singleton-admin authorization. Reads fresh values, then uses the
// same publication validation, RLS and confirmed returning UPDATE as the editor.
export async function updateManagedPhoto(client:SupabaseClient<Database>,id:string,patch:ManagerPatch):Promise<ManagerResult> {
  const read = async () => {
    const {data,error}=await client.from('photos').select(photoEditProjection).eq('id',id).single();
    return error ? null : data;
  };
  try {
    const current=await read();
    if(!current)return {id,photo:null,error:'Photo unavailable. Reload the page.'};
    if(current.context==='hotel' && 'city_id' in patch)return {id,photo:current,error:'Hotel geography belongs to the Hotel. Edit its Hotel instead.'};
    const next={...current,...patch};
    // Demotion necessarily removes Featured; promoting never invents eligibility.
    if(patch.status==='draft'||patch.classification==='record')next.featured=false;
    const form=new FormData();
    for(const key of ['context','hotel_id','city_id','classification','status','caption','description','editorial_order'] as const)form.set(key,String(next[key]??''));
    form.set('featured',next.featured?'yes':'');
    const saved=await savePhotoEdit(client,id,form);
    if(saved.savedPhoto)return {id,photo:saved.savedPhoto};
    const detail=Object.values(saved.errors??{}).join(' ');
    return {id,photo:await read(),error:detail||saved.error||'Save could not be confirmed. Reload before retrying.'};
  } catch {return {id,photo:null,error:'Save could not be confirmed. Reload before retrying.'};}
}
