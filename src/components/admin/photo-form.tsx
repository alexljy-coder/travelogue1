'use client';

import { useActionState, useState } from 'react';
import { savePhoto } from '@/app/admin/(protected)/photos/actions';
import type { PhotoEditSnapshot, PhotoEditState } from '@/lib/photos/edit';
import type { Photo } from '@/lib/photos/ingestion';
import type { CityOption, Country, Hotel } from '@/lib/admin/catalog';
import { emptyFormState } from '@/lib/admin/form-state';
import { CityChoice } from './city-choice';
import { Feedback, Field } from './form-fields';

export function PhotoForm({ photo, cities, countries, hotels }: { photo: Photo; cities: CityOption[]; countries: Country[]; hotels: Hotel[] }) {
  const [state, action, pending] = useActionState<PhotoEditState, FormData>(async (previous, form) => {
    const result = await savePhoto(photo.id, previous, form);
    // Failed saves must not remount fields or lose pending City/metadata edits.
    return {...result, savedRevision: result.savedRevision ?? previous.savedRevision};
  }, emptyFormState);
  return <PhotoEditorFields key={state.savedRevision ?? photo.id} photo={state.savedPhoto ?? photo} cities={cities} countries={countries} hotels={hotels} state={state} action={action} pending={pending}/>;
}

// Initialize controlled fields from the confirmed database snapshot after each
// successful save; keep their pending values through validation or SQL errors.
function PhotoEditorFields({photo,cities,countries,hotels,state,action,pending}: {
  photo:PhotoEditSnapshot; cities:CityOption[]; countries:Country[]; hotels:Hotel[];
  state:PhotoEditState; action:(form:FormData)=>void; pending:boolean;
}) {
  const [editorial,setEditorial]=useState({
    classification:photo.classification,status:photo.status,featured:photo.featured,
    caption:photo.caption??'',description:photo.description??'',
    editorial_order:photo.editorial_order?.toString()??'',hotel_id:photo.hotel_id??'',
  });
  const [cityId,setCityId]=useState(photo.city_id ?? '');
  const [context,setContext]=useState(photo.context);
  const formId='photo-editor';
  return <div className="editor"><form id={formId} action={action}>
    <Feedback state={state} />
    <div className="field"><label htmlFor={`${formId}-classification`}>Classification (required)</label><select id={`${formId}-classification`} name="classification" value={editorial.classification} onChange={event=>setEditorial({...editorial,classification:event.target.value})} required><option value="nice">Nice</option><option value="record">Record</option></select><span className="field-error">{state.errors?.classification}</span></div>
    <div className="field"><label htmlFor="photo-context">Context (required)</label><select id="photo-context" name="context" value={context} onChange={e=>{setContext(e.target.value);}}><option value="travel">Travel</option><option value="hotel">Hotel</option></select><span className="field-error">{state.errors?.context}</span></div>
    <div className="field"><label htmlFor={`${formId}-status`}>Status (required)</label><select id={`${formId}-status`} name="status" required value={editorial.status} onChange={event=>setEditorial({...editorial,status:event.target.value})}><option value="draft">Draft</option><option value="published">Published</option></select><span className="field-error">{state.errors?.status}</span></div>
    {context==='hotel' && <div className="field"><label htmlFor="photo-hotel">Hotel (required when Published)</label><select key={context} id="photo-hotel" name="hotel_id" value={editorial.hotel_id} onChange={event=>setEditorial({...editorial,hotel_id:event.target.value})}><option value="">Not assigned</option>{hotels.map(s=><option key={s.id} value={s.id}>{s.name} · {s.status}</option>)}</select><span className="field-error">{state.errors?.hotel_id}</span></div>}
    <label className="checkbox"><input type="checkbox" name="featured" value="yes" checked={editorial.featured} onChange={event=>setEditorial({...editorial,featured:event.target.checked})} />Featured (optional; Published + Nice only)</label><span className="field-error">{state.errors?.featured}</span>
    <Field formId={formId} state={state} name="caption" label="Caption (optional)" maxLength={2000} value={editorial.caption} onChange={event=>setEditorial({...editorial,caption:event.target.value})} />
    <div className="field"><label htmlFor={`${formId}-description`}>Description (optional)</label><textarea id={`${formId}-description`} name="description" aria-invalid={!!state.errors?.description} aria-describedby={`${formId}-description-error`} rows={5} maxLength={20000} value={editorial.description} onChange={event=>setEditorial({...editorial,description:event.target.value})}/><span id={`${formId}-description-error`} className="field-error">{state.errors?.description}</span></div>
    <Field formId={formId} state={state} name="editorial_order" label="Display position (optional)" type="number" min={0} step={1} value={editorial.editorial_order} onChange={event=>setEditorial({...editorial,editorial_order:event.target.value})} />
  </form>
    {context==='travel' && <CityChoice formId={formId} cities={cities} countries={countries} value={cityId} onChange={setCityId} state={state} filterCountry />}
    <button form={formId} disabled={pending}>{pending ? 'Saving…' : 'Save Photo'}</button>
  </div>;
}
