'use client';

import { useActionState, useState } from 'react';
import { savePhoto } from '@/app/admin/(protected)/photos/actions';
import type { Photo } from '@/lib/photos/ingestion';
import type { CityOption, Country, Hotel } from '@/lib/admin/catalog';
import { emptyFormState } from '@/lib/admin/form-state';
import { CityChoice } from './city-choice';
import { DescriptionField, Feedback, Field, StatusField } from './form-fields';

export function PhotoForm({ photo, cities, countries, hotels }: { photo: Photo; cities: CityOption[]; countries: Country[]; hotels: Hotel[] }) {
  const [state, action, pending] = useActionState(savePhoto.bind(null, photo.id), emptyFormState);
  const [cityId,setCityId]=useState(photo.city_id ?? '');
  const [context,setContext]=useState(photo.context);
  const formId='photo-editor';
  return <div className="editor"><form id={formId} action={action}>
    <Feedback state={state} />
    <div className="field"><label htmlFor={`${formId}-classification`}>Classification (required)</label><select id={`${formId}-classification`} name="classification" defaultValue={state.values?.classification ?? photo.classification} required><option value="nice">Nice</option><option value="record">Record</option></select><span className="field-error">{state.errors?.classification}</span></div>
    <div className="field"><label htmlFor="photo-context">Context (required)</label><select id="photo-context" name="context" value={context} onChange={e=>{setContext(e.target.value);}}><option value="travel">Travel</option><option value="hotel">Hotel</option></select><span className="field-error">{state.errors?.context}</span></div>
    <StatusField formId={formId} state={state} initial={photo.status} />
    {context==='hotel' && <div className="field"><label htmlFor="photo-hotel">Hotel (required when Published)</label><select key={context} id="photo-hotel" name="hotel_id" defaultValue={state.values?.hotel_id??photo.hotel_id??''}><option value="">Not assigned</option>{hotels.map(s=><option key={s.id} value={s.id}>{s.name} · {s.status}</option>)}</select><span className="field-error">{state.errors?.hotel_id}</span></div>}
    <label className="checkbox"><input type="checkbox" name="featured" value="yes" defaultChecked={state.values ? state.values.featured === 'yes' : photo.featured} />Featured (optional; Published + Nice only)</label><span className="field-error">{state.errors?.featured}</span>
    <Field formId={formId} state={state} name="caption" label="Caption (optional)" maxLength={2000} initial={photo.caption} />
    <DescriptionField formId={formId} state={state} initial={photo.description} />
    <Field formId={formId} state={state} name="editorial_order" label="Display position (optional)" type="number" min={0} step={1} initial={photo.editorial_order} />
  </form>
    {context==='travel' && <CityChoice formId={formId} cities={cities} countries={countries} value={cityId} onChange={setCityId} state={state} filterCountry />}
    <button form={formId} disabled={pending}>{pending ? 'Saving…' : 'Save Photo'}</button>
  </div>;
}
