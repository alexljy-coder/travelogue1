'use client';
import {useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import type {CityOption,Country} from '@/lib/admin/catalog';
import {CityCreator} from './city-choice';
import {candidateCoordinates,candidateLabel} from './coordinate-picker';
import {lookupExistingCities,saveCityCoordinateChanges,type CityLookupReview} from '@/app/admin/(protected)/geography-actions';
import {coordinatesInput,type CoordinateValues} from '@/lib/geography/model';
import type {CoordinateChange,CoordinateResult} from '@/lib/geography/persistence';
type City=CityOption & {country_code:string};
type Review=CityLookupReview & {selected:boolean;candidateId:string;replace:boolean};
function snapshot(city:City):CoordinateValues{return {latitude:city.latitude,longitude:city.longitude,coordinate_source:city.coordinate_source as 'manual'|'geonames'|null,geonames_id:city.geonames_id};}
export function CityManager({cities,countries}:{cities:City[];countries:Country[]}){
 const [busy,setBusy]=useState(false),running=useRef(false),router=useRouter();
 const [reviews,setReviews]=useState<Review[]>([]),[results,setResults]=useState<(CoordinateResult & {name?:string})[]>([]),[error,setError]=useState('');
 const [persisted,setPersisted]=useState<Record<string,CoordinateValues>>({});
 const rows=cities.map(city=>({...city,...persisted[city.id]}));
 async function lookup(ids:string[],includeAssigned=false){
  if(running.current||!ids.length)return;running.current=true;setBusy(true);setError('');setResults([]);
  try{const found=await lookupExistingCities({ids,includeAssigned});setReviews(found.map(row=>({...row,selected:row.result?.status==='unambiguous'&&row.coordinates.latitude===null,candidateId:row.result?.status==='unambiguous'?String(row.result.candidates[0].id):'',replace:false})));}
  catch{setError('Lookup could not be completed. No coordinates were written. You can use manual coordinates.');}
  finally{running.current=false;setBusy(false);}
 }
 async function save(changes:CoordinateChange[]){
  if(running.current||!changes.length)return;running.current=true;setBusy(true);setResults([]);setError('');
  try{
   const outcome=await saveCityCoordinateChanges(changes);setResults(outcome.map(row=>({...row,name:rows.find(city=>city.id===row.id)?.name})));
   setPersisted(old=>({...old,...Object.fromEntries(outcome.flatMap(row=>row.coordinates?[[row.id,row.coordinates]]:[]))}));
   setReviews(old=>old.filter(row=>!outcome.some(result=>result.id===row.id&&!result.error)));
  }catch{setError('The save could not be confirmed. Reload and review persisted coordinates before retrying.');}
  finally{running.current=false;setBusy(false);router.refresh();}
 }
 const updateReview=(id:string,patch:Partial<Review>)=>setReviews(old=>old.map(row=>row.id===id?{...row,...patch}:row));
 return <section>
  <details><summary>Create a Destination</summary><CityCreator countries={countries} onCreated={()=>router.refresh()}/></details>
  <button disabled={busy||!rows.some(city=>city.latitude===null)} onClick={()=>void lookup(rows.filter(city=>city.latitude===null).map(city=>city.id))}>Look up missing coordinates on this page</button>
  <p className="hint">Lookup never saves automatically. Review suggestions below and approve them. Existing/manual coordinates require explicit replacement approval.</p>
  {busy&&<p role="status">Working on geographical coordinates…</p>}{error&&<p role="alert" className="error">{error}</p>}
  {!!results.length&&<div role="status"><p>{results.filter(row=>!row.error).length} saved · {results.filter(row=>row.error).length} failed</p><ul>{results.map(row=><li key={row.id} className={row.error?'error':'success'}>{row.name??cities.find(city=>city.id===row.id)?.name??row.id}: {row.error??'Coordinates saved'}</li>)}</ul></div>}
  {!rows.length&&<p>No Destinations match this page.</p>}
  <div className="table-wrap"><table><thead><tr><th>Destination</th><th>Country</th><th>Coordinates</th><th>Source</th><th>Manage</th></tr></thead><tbody>{rows.map(city=><tr key={city.id}><td>{city.name}</td><td>{city.country_name} ({city.country_code})</td><td>{city.latitude===null?'Missing':<>Assigned<br/>{city.latitude}, {city.longitude}</>}</td><td>{city.coordinate_source??(city.latitude===null?'—':'Unspecified (existing coordinates)')}{city.geonames_id&&<> · #{city.geonames_id}</>}</td><td><button disabled={busy} onClick={()=>void lookup([city.id],true)}>Look up {city.name}</button><ManualCoordinates key={`${city.id}:${city.latitude}:${city.longitude}:${city.coordinate_source}`} city={city} busy={busy} save={save}/></td></tr>)}</tbody></table></div>
  {!!reviews.length&&<section><h2>Review geographical suggestions</h2><p>No changes are saved until you approve. Names, slugs and Country assignments are retained.</p>
   <button disabled={busy} onClick={()=>setReviews(old=>old.map(row=>({...row,selected:row.result?.status==='unambiguous'&&(row.coordinates.latitude===null||row.replace)})))}>Select all unambiguous matches</button>
   <div className="table-wrap"><table><thead><tr><th>Approve</th><th>Existing destination</th><th>Match status</th><th>Suggested match / region / coordinates</th><th>Existing coordinates</th></tr></thead><tbody>{reviews.map(row=><tr key={row.id}>
    <td><input type="checkbox" aria-label={`Approve ${row.name} (${row.country_code})`} checked={row.selected} disabled={busy||!row.candidateId||(row.coordinates.latitude!==null&&!row.replace)} onChange={event=>updateReview(row.id,{selected:event.target.checked})}/></td>
    <td>{row.name}<br/>{row.country_name} ({row.country_code})</td><td>{row.error??(row.result?.status==='none'?'No match':row.result?.status==='ambiguous'?'Multiple possible matches':'Unambiguous match')}</td>
    <td>{row.result?.candidates.length?<label>Candidate for {row.name}<select aria-label={`Candidate for ${row.name}`} disabled={busy} value={row.candidateId} onChange={event=>updateReview(row.id,{candidateId:event.target.value,selected:!!event.target.value&&(row.coordinates.latitude===null||row.replace)})}><option value="">Choose explicitly</option>{row.result.candidates.map(candidate=><option key={candidate.id} value={candidate.id}>{candidateLabel(candidate)}</option>)}</select></label>:'Unchanged — enter manual coordinates if needed.'}{(row.result?.total??0)>20&&<p>20 of {row.result?.total} candidates shown. Use a more specific name or manual coordinates.</p>}</td>
    <td>{row.coordinates.latitude===null?'Missing':<>{row.coordinates.latitude}, {row.coordinates.longitude}<br/>{row.coordinates.coordinate_source??'Unspecified'}<label className="checkbox"><input type="checkbox" checked={row.replace} disabled={busy} onChange={event=>updateReview(row.id,{replace:event.target.checked,selected:false})}/>Explicitly approve replacing existing coordinates</label></>}</td>
   </tr>)}</tbody></table></div>
   <button disabled={busy||!reviews.some(row=>row.selected)} onClick={()=>void save(reviews.filter(row=>row.selected).flatMap(row=>{const candidate=row.result?.candidates.find(candidate=>String(candidate.id)===row.candidateId);return candidate?[{id:row.id,coordinates:candidateCoordinates(candidate),expected:row.coordinates,replace:row.replace}]:[];}))}>Approve {reviews.filter(row=>row.selected).length} selected destinations</button>
  </section>}
 </section>;
}
function ManualCoordinates({city,busy,save}:{city:City;busy:boolean;save:(changes:CoordinateChange[])=>Promise<void>}){
 const [validation,setValidation]=useState('');
 const [latitude,setLatitude]=useState(city.latitude===null?'':String(city.latitude)),[longitude,setLongitude]=useState(city.longitude===null?'':String(city.longitude)),[replace,setReplace]=useState(false);
 return <details><summary>Manual coordinates for {city.name}</summary><form onSubmit={event=>{event.preventDefault();const lat=latitude.trim()?Number(latitude):null,lon=longitude.trim()?Number(longitude):null;const coordinates=coordinatesInput.safeParse({latitude:lat,longitude:lon,coordinate_source:lat===null&&lon===null?null:'manual',geonames_id:null});if(!coordinates.success){setValidation(coordinates.error.issues.map(issue=>issue.message).join(' '));return;}setValidation('');void save([{id:city.id,coordinates:coordinates.data,expected:snapshot(city),replace}]);}}>
  {validation&&<p role="alert" className="error">{validation}</p>}
  <label>Latitude<input aria-label={`Latitude for ${city.name}`} type="number" step="any" min={-90} max={90} disabled={busy} value={latitude} onChange={event=>setLatitude(event.target.value)}/></label>
  <label>Longitude<input aria-label={`Longitude for ${city.name}`} type="number" step="any" min={-180} max={180} disabled={busy} value={longitude} onChange={event=>setLongitude(event.target.value)}/></label>
  {city.latitude!==null&&<label className="checkbox"><input type="checkbox" checked={replace} disabled={busy} onChange={event=>setReplace(event.target.checked)}/>Explicitly replace or clear existing coordinates</label>}
  <button disabled={busy||(city.latitude!==null&&!replace)}>Save manual coordinates for {city.name}</button>
 </form></details>;
}
