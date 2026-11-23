import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { photoEditSchema } from '@/lib/validation/photo';
import { uuidSchema } from '@/lib/validation/content';
import { photoPublicationErrors, type PhotoParents, type PublicationStatus } from '@/lib/validation/publishing';
import { valuesFor, validationState, databaseError, type FormState } from '@/lib/admin/form-state';

type PhotoRow = Database['public']['Tables']['photos']['Row'];
export const photoEditProjection = 'id,context,city_id,hotel_id,status,classification,featured,caption,description,editorial_order' as const;
export type PhotoEditSnapshot = Pick<PhotoRow, 'id'|'context'|'city_id'|'hotel_id'|'status'|'classification'|'featured'|'caption'|'description'|'editorial_order'>;
export type PhotoEditState = FormState & {savedPhoto?: PhotoEditSnapshot; savedRevision?: string};

// Called only after requireAdmin. SQL operations retain the authenticated client's RLS.
export async function savePhotoEdit(client: SupabaseClient<Database>, id: string, form: FormData): Promise<PhotoEditState> {
  try { return await persistPhotoEdit(client,id,form); }
  catch { return {error:'The save could not be confirmed. Reload the photo before trying again.',values:valuesFor(form,photoEditFields)}; }
}
const photoEditFields = ['context','hotel_id','classification','status','featured','city_id','caption','description','editorial_order'];
async function persistPhotoEdit(client: SupabaseClient<Database>, id: string, form: FormData): Promise<PhotoEditState> {
  const values = valuesFor(form,photoEditFields);
  if (!uuidSchema.safeParse(id).success) return { error: 'Invalid Photo identifier.', values };
  const result = photoEditSchema.safeParse(values);
  if (!result.success) return validationState(values, result.error.issues);
  const { data: photo, error: photoError } = await client.from('photos').select('*').eq('id', id).single();
  if (photoError || !photo || photo.processing_status !== 'ready') return { error: 'Only a ready photo can be edited. Check import or deletion status.', values };
  const record = result.data;
  const parents: PhotoParents = {};
  if (record.city_id) {
    const {data,error}=await client.from('cities').select('id').eq('id',record.city_id).maybeSingle();
    if(error || !data) return {error:'Select an existing City.',values};
  }
  // Keep historical links when the geography and context are unchanged.
  const legacy=record.context==='travel' && record.city_id===photo.city_id
    ? {trip_id:photo.trip_id,location_id:photo.location_id}
    : {trip_id:null,location_id:null};
  if (record.hotel_id) {
    const {data,error} = await client.from('hotels').select('id,status').eq('id',record.hotel_id).maybeSingle();
    if(error || !data) return {error:'Unable to verify the selected Hotel.',values};
    parents.hotel={id:data.id,status:data.status as PublicationStatus};
  }
  const errors = photoPublicationErrors({ ...photo, ...record, ...legacy, context: record.context, processing_status: 'ready' }, parents);
  if (errors.length) return { error: errors.join(' '), values };
  const { data: savedPhoto, error } = await client.from('photos').update({...record,...legacy}).eq('id', id).eq('processing_status','ready').select(photoEditProjection).single();
  if (error) return { error: !error.code || error.code==='PGRST116'
    ? 'The save could not be confirmed. Reload the photo before trying again.'
    : databaseError(error), values };
  if (!savedPhoto) return {error:'The save could not be confirmed. Reload the photo before trying again.',values};
  return {message:'Photo saved.', savedPhoto, savedRevision:crypto.randomUUID()};
}
