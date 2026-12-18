'use client';

import { useActionState, useId, useState } from 'react';
import { createCity, type GeographyState } from '@/app/admin/(protected)/content-actions';
import type { CityOption, Country } from '@/lib/admin/catalog';
import { slugify } from '@/lib/validation/content';
import { Feedback, Field } from './form-fields';
import { CoordinatePicker } from './coordinate-picker';
import { emptyCoordinates,type CoordinateValues } from '@/lib/geography/model';
import type { FormState } from '@/lib/admin/form-state';

export function CityChoice({ formId, cities: initialCities, countries: initialCountries, value, onChange, state, filterCountry = false }: {
  filterCountry?: boolean; formId: string; cities: CityOption[]; countries: Country[]; value: string;
  onChange: (id: string) => void; state: FormState;
}) {
  const [createdCities, setCities] = useState<CityOption[]>([]);
  const [createdCountries, setCountries] = useState<Country[]>([]);
  const cities = [...new Map([...createdCities, ...initialCities].map((city) => [city.id, city])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const countries = [...new Map([...createdCountries, ...initialCountries].map((country) => [country.id, country])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const [countryFilter,setCountryFilter]=useState('');
  const countryId=cities.find(city=>city.id===value)?.country_id ?? countryFilter;
  const options=filterCountry && countryId ? cities.filter(city=>city.country_id===countryId) : cities;
  const id = `${formId}-city_id`;
  return <section className="city-choice">
    {filterCountry && <div className="field"><label htmlFor={id+'-country'}>Country</label><select id={id+'-country'} value={countryId} onChange={event=>{setCountryFilter(event.target.value);onChange('');}}><option value="">All countries</option>{countries.map(country=><option key={country.id} value={country.id}>{country.name}</option>)}</select></div>}
    <div className="field"><label htmlFor={id}>{filterCountry ? 'Destination' : 'Destination (required)'}</label><select form={formId} id={id} name="city_id" required={!filterCountry} value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={!!state.errors?.city_id} aria-describedby={`${id}-error`}>
      <option value="">Select a Destination</option>
      {options.map((city) => <option key={city.id} value={city.id}>{city.name} · {city.country_name} ({city.slug})</option>)}
    </select><span id={`${id}-error`} className="field-error">{state.errors?.city_id}</span></div>
    {!cities.length && <p>No Destinations yet. Create one below.</p>}
    <details><summary>Create a Destination</summary><CityCreator countries={countries} onCreated={(city, country) => {
      setCities((current) => [...current.filter((item) => item.id !== city.id), city].sort((a, b) => a.name.localeCompare(b.name)));
      setCountries((current) => [...current.filter((item) => item.id !== country.id), country].sort((a, b) => a.name.localeCompare(b.name)));
      setCountryFilter(country.id);
      onChange(city.id);
    }} /></details>
  </section>;
}

export function CityCreator({ countries, onCreated }: { countries: Country[]; onCreated: (city: CityOption, country: Country) => void }) {
  const formId = useId();
  const [name,setName]=useState('');
  const [newCountryCode,setNewCountryCode]=useState('');
  const [coordinates,setCoordinates]=useState<CoordinateValues>(emptyCoordinates);
  const [countryId, setCountryId] = useState(countries.length ? '' : 'new');
  const [slug, setSlug] = useState('');
  const [autoSlug, setAutoSlug] = useState(true);
  const [countrySlug, setCountrySlug] = useState('');
  const [autoCountrySlug, setAutoCountrySlug] = useState(true);
  const [state, action, pending] = useActionState(async (previous: GeographyState, form: FormData) => {
    const result = await createCity(previous, form);
    if (result.city && result.country) {
      onCreated(result.city, result.country);
      setCountryId(result.country.id);
      setSlug('');
      setCountrySlug('');
      setAutoSlug(true);
      setAutoCountrySlug(true);
      setCoordinates(emptyCoordinates);
    }
    return result;
  }, {});
  return <form id={formId} action={action} className="panel">
    <Feedback state={state} />
    <Field formId={formId} state={state} name="name" label="Destination name (required)" required maxLength={200} onChange={(event) => { setName(event.target.value);if(coordinates.coordinate_source==='geonames')setCoordinates(emptyCoordinates);if (autoSlug) setSlug(slugify(event.target.value)); }} />
    <Field formId={formId} state={state} name="slug" label="Destination URL name (required)" value={slug} required maxLength={200} onChange={(event) => { setAutoSlug(false); setSlug(event.target.value); }} />
    <p className="hint">Suggested from the name. Edit it to distinguish different Destinations with the same name.</p>
    <div className="field"><label htmlFor={`${formId}-country`}>Country (required)</label><select id={`${formId}-country`} name="country_id" required value={countryId} onChange={(event) => {setCountryId(event.target.value);setCoordinates(emptyCoordinates);}}>
      <option value="">Select a Country</option>{countries.map((country) => <option key={country.id} value={country.id}>{country.name} ({country.code})</option>)}<option value="new">Create a new Country</option>
    </select><span className="field-error">{state.errors?.country_id}</span></div>
    {countryId === 'new' && <fieldset><legend>New Country</legend>
      <Field formId={formId} state={state} name="country_name" label="Country name (required)" required maxLength={200} onChange={(event) => { if (autoCountrySlug) setCountrySlug(slugify(event.target.value)); }} />
      <Field formId={formId} state={state} name="country_code" label="Two-letter Country code (required)" required minLength={2} maxLength={2} placeholder="CN" onChange={event=>{setNewCountryCode(event.target.value.toUpperCase());setCoordinates(emptyCoordinates);}} />
      <Field formId={formId} state={state} name="country_slug" label="Country URL name (required)" required value={countrySlug} onChange={(event) => { setAutoCountrySlug(false); setCountrySlug(event.target.value); }} />
    </fieldset>}
    <p className="hint">A Destination can be a city, park, island, mountain, lake or region. Review the feature type before choosing coordinates.</p><CoordinatePicker name={name} countryCode={countryId==='new'?newCountryCode:countries.find(country=>country.id===countryId)?.code??''} value={coordinates} onChange={setCoordinates}/>
    <p className="hint">Representative point only. Leave both coordinates empty if unknown. Matching identities are reused; existing coordinates are preserved.</p>
    <button disabled={pending} type="submit">{pending ? 'Saving Destination…' : 'Create or select Destination'}</button>
  </form>;
}
