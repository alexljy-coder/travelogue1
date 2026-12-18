'use client';
import {useEffect,useRef,useState} from 'react';
import {lookupCityDestination} from '@/app/admin/(protected)/geography-actions';
import {emptyCoordinates,type CoordinateValues,type GeoLookup,type PublicCandidate} from '@/lib/geography/model';
export function candidateCoordinates(candidate:PublicCandidate):CoordinateValues{return {latitude:candidate.latitude,longitude:candidate.longitude,coordinate_source:'geonames',geonames_id:candidate.id};}
export function candidateLabel(candidate:PublicCandidate){return `${candidate.name} · ${candidate.countryName} (${candidate.countryCode}) · ${(candidate.region&&candidate.region!=='00'?candidate.region:'Region unspecified')} · ${candidate.featureName} (${candidate.feature}) · ${candidate.latitude}, ${candidate.longitude} · GeoNames #${candidate.id}`;}
export function CoordinatePicker({name,countryCode,value,onChange}:{name:string;countryCode:string;value:CoordinateValues;onChange:(value:CoordinateValues)=>void}){
 const [lookup,setLookup]=useState<{key:string;result?:GeoLookup;error?:string}|null>(null);
 const [loading,setLoading]=useState('');
 const [manualKey,setManualKey]=useState('');
 const sequence=useRef(0),cache=useRef(new Map<string,{result?:GeoLookup;error?:string}>());
 const change=useRef(onChange);useEffect(()=>{change.current=onChange;},[onChange]);
 const key=`${countryCode}:${name.trim()}`;const manual=manualKey===key||(value.coordinate_source==='manual'&&(value.latitude!==null||value.longitude!==null));
 useEffect(()=>{
  const current=++sequence.current;let disposed=false;
  if(name.trim().length<2||!/^[A-Z]{2}$/.test(countryCode))return;
  const timer=setTimeout(async()=>{
   setLoading(key);
   try{
    let response=cache.current.get(key);
    if(!response){response=await lookupCityDestination({name,countryCode});if(response.result){cache.current.set(key,response);while(cache.current.size>32)cache.current.delete(cache.current.keys().next().value!);}}
    if(disposed||sequence.current!==current)return;
    setLookup({key,...response});
    if(!manual){const match=response.result?.status==='unambiguous'?response.result.candidates[0]:null;change.current(match?candidateCoordinates(match):emptyCoordinates);}
   }catch{if(!disposed&&sequence.current===current)setLookup({key,error:'Lookup unavailable. You can enter coordinates manually or create the Destination without them.'});}
   finally{if(!disposed&&sequence.current===current)setLoading('');}
  },650);
  return()=>{clearTimeout(timer);disposed=true;};
 },[name,countryCode,key,manual]);
 const active=lookup?.key===key?lookup:null;
 return <fieldset><legend>Representative coordinates (optional)</legend>
  <p className="hint">Lookup uses only destination name and Country, never Photo GPS. You can save without coordinates.</p>
  {loading===key&&<p role="status">Looking up destination…</p>}
  {active?.error&&<p role="status">{active.error}</p>}
  {active?.result&&<><p>{active.result.status==='none'?'No exact match. Leave empty or enter manual coordinates.':active.result.status==='unambiguous'?'One exact country-matched suggestion selected. Review before saving.':`${active.result.total} possible matches. Select a candidate explicitly, or use manual coordinates.`}</p>
   {!!active.result.candidates.length&&<label>Geographical suggestion<select aria-label="Geographical suggestion" value={value.coordinate_source==='geonames'?String(value.geonames_id):''} onChange={event=>{setManualKey(key);const candidate=active.result?.candidates.find(row=>String(row.id)===event.target.value);onChange(candidate?candidateCoordinates(candidate):emptyCoordinates);}}><option value="">No suggestion selected</option>{active.result.candidates.map(candidate=><option key={candidate.id} value={candidate.id}>{candidateLabel(candidate)}</option>)}</select></label>}
   {active.result.total>20&&<p>Only the first 20 candidates are shown. Use a more specific name or manual coordinates; this is not an unambiguous match.</p>}
  </>}
  <div className="field-pair">{(['latitude','longitude'] as const).map(field=><label key={field}>Destination {field} (optional)<input aria-label={`Destination ${field} (optional)`} name={field} type="number" step="any" min={field==='latitude'?-90:-180} max={field==='latitude'?90:180} value={value[field]??''} onChange={event=>{setManualKey(key);const next={...value,[field]:event.target.value===''?null:Number(event.target.value),geonames_id:null};onChange({...next,coordinate_source:next.latitude===null&&next.longitude===null?null:'manual'});}}/></label>)}</div>
  <input type="hidden" name="coordinate_source" value={value.latitude===null&&value.longitude===null?'':value.coordinate_source??'manual'}/><input type="hidden" name="geonames_id" value={value.geonames_id??''}/>
  <button type="button" onClick={()=>{setManualKey(key);onChange(emptyCoordinates);}}>Leave coordinates empty</button>
  {value.coordinate_source&&<p>Source: {value.coordinate_source}{value.geonames_id?` · GeoNames #${value.geonames_id}`:''}</p>}
  <small>Geographical data: <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Suggestions are representative points, not boundaries.</small>
 </fieldset>;
}
