'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import type {Country,CityOption,Hotel} from '@/lib/admin/catalog';
import type {ManagerPhoto,ManagerPatch,ManagerResult} from '@/lib/photos/manager';
import {updatePhotos} from '@/app/admin/(protected)/photos/manager-actions';

type Props={photos:ManagerPhoto[];countries:Country[];cities:CityOption[];hotels:Hotel[];query:Record<string,string|undefined>;total:number};
export function PhotoManager({photos,countries,cities,hotels,query,total}:Props){
  const [mode,setMode]=useState<'table'|'grid'>('table');
  const [selected,setSelected]=useState<Set<string>>(new Set());
  const [overrides,setOverrides]=useState<Record<string,ManagerResult>>({});
  const [results,setResults]=useState<(ManagerResult & {filename?:string})[]>([]);
  const [saving,setBusy]=useState(false);const [needsReload,setNeedsReload]=useState(false);const busy=saving||needsReload;const lock=useRef(false);const router=useRouter();
  const [action,setAction]=useState('published');const [bulkCountry,setBulkCountry]=useState('');const [bulkCity,setBulkCity]=useState('');
  const [filterCountry,setFilterCountry]=useState(query.country??'');
  const rows=photos.map(row=>({...row,...overrides[row.id]?.photo}));
  const ids=rows.filter(row=>selected.has(row.id)).map(row=>row.id);
  async function mutate(targets:string[],patch:ManagerPatch){
    if(lock.current||!targets.length)return [];
    lock.current=true;setBusy(true);setResults([]);
    try{
      const outcome=await updatePhotos({ids:targets,patch});
      setResults(outcome.map(item=>({...item,filename:rows.find(row=>row.id===item.id)?.filename})));setOverrides(old=>({...old,...Object.fromEntries(outcome.map(item=>[item.id,item]))}));
      return outcome;
    }catch{
      const outcome=targets.map(id=>({id,photo:null,error:'The result could not be confirmed. Reload this page before retrying.'}));
      setResults(outcome.map(item=>({...item,filename:rows.find(row=>row.id===item.id)?.filename})));setNeedsReload(true);
      return outcome;
    }finally{router.refresh();lock.current=false;setBusy(false);}
  }
  const cityOf=(row:ManagerPhoto)=>cities.find(c=>c.id===(row.context==='hotel'?hotels.find(h=>h.id===row.hotel_id)?.city_id:row.city_id));
  const choose=(id:string,checked:boolean)=>setSelected(old=>{const next=new Set(old);if(checked)next.add(id);else next.delete(id);return next;});
  const selection=(row:ManagerPhoto)=><input type="checkbox" aria-label={`Select ${row.filename}`} disabled={busy} checked={selected.has(row.id)} onChange={e=>choose(row.id,e.target.checked)}/>;
  const preview=(row:ManagerPhoto)=>row.processing_status==='ready'?<Image unoptimized src={`/admin/photos/${row.id}/image/thumbnail`} width={row.width} height={row.height} alt={row.caption||row.filename} loading="lazy"/>:<span>Preview unavailable · recovery required</span>;
  const controls=(row:ManagerPhoto)=><fieldset className="manager-controls" disabled={busy||row.processing_status!=='ready'||overrides[row.id]?.photo===null}>
    <label>Status<select aria-label={`Status for ${row.filename}`} value={row.status} onChange={e=>void mutate([row.id],{status:e.target.value as 'draft'|'published'})}><option value="draft">Draft</option><option value="published">Published</option></select></label>
    <label>Classification<select aria-label={`Classification for ${row.filename}`} value={row.classification} onChange={e=>void mutate([row.id],{classification:e.target.value as 'nice'|'record'})}><option value="nice">Nice</option><option value="record">Record</option></select></label>
    <label className="checkbox"><input aria-label={`Featured for ${row.filename}`} type="checkbox" checked={row.featured} onChange={e=>void mutate([row.id],{featured:e.target.checked})}/>Featured</label>
  </fieldset>;
  return <section className="photo-manager">
    <p>Edits save immediately, except captions which use Save caption. Setting Draft or Record removes Featured. Country is derived from the selected Destination.</p>
    <form className="manager-filters" action="/admin/photos">
      {query.hotel&&<input type="hidden" name="hotel" value={query.hotel}/>}
      <label>Country<select aria-label="Country filter" name="country" value={filterCountry} onChange={e=>setFilterCountry(e.target.value)} disabled={busy}><option value="">All countries</option>{countries.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Destination<select aria-label="Destination filter" key={filterCountry} name="city" defaultValue={cities.some(c=>c.id===query.city&&(!filterCountry||c.country_id===filterCountry))?query.city:''} disabled={busy}><option value="">All destinations</option>{cities.filter(c=>!filterCountry||c.country_id===filterCountry).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Status<select aria-label="Status filter" name="status" defaultValue={query.status??''} disabled={busy}><option value="">All statuses</option><option value="draft">Draft</option><option value="published">Published</option></select></label>
      <label>Classification<select aria-label="Classification filter" name="classification" defaultValue={query.classification??''} disabled={busy}><option value="">Nice + Record</option><option value="nice">Nice</option><option value="record">Record</option></select></label>
      <label>Featured<select aria-label="Featured filter" name="featured" defaultValue={query.featured??''} disabled={busy}><option value="">All</option><option value="yes">Featured</option><option value="no">Not Featured</option></select></label>
      <label>Filename<input name="filename" defaultValue={query.filename??''} maxLength={200} disabled={busy}/></label>
      <label>Sort<select name="sort" defaultValue={query.sort??'import'} disabled={busy}><option value="import">Import date · newest</option><option value="capture">Capture date · newest, unknown last</option></select></label>
      <label>Per page<select name="size" defaultValue={query.size??'30'} disabled={busy}>{[30,60,100].map(n=><option key={n}>{n}</option>)}</select></label>
      <button disabled={busy}>Apply filters</button>
    </form>
    <div className="manager-toolbar"><p>{total} matching · {ids.length} selected on this page</p><button type="button" aria-pressed={mode==='table'} onClick={()=>setMode('table')}>Table view</button><button type="button" aria-pressed={mode==='grid'} onClick={()=>setMode('grid')}>Grid view</button>
      <label><input type="checkbox" disabled={busy||!rows.length} checked={!!rows.length&&ids.length===rows.length} onChange={e=>setSelected(e.target.checked?new Set(rows.map(r=>r.id)):new Set())}/>Select all on this page</label></div>
    <fieldset disabled={busy||!ids.length} className="manager-bulk"><legend>Selected photos</legend>
      <label>Bulk action<select aria-label="Bulk action" value={action} onChange={e=>setAction(e.target.value)}><option value="published">Publish</option><option value="draft">Set Draft (removes Featured)</option><option value="nice">Mark Nice</option><option value="record">Mark Record (removes Featured)</option><option value="featured">Mark Featured</option><option value="unfeatured">Remove Featured</option><option value="city">Assign Country / Destination (normal photos only)</option></select></label>
      {action==='city'&&<><label>Country<select aria-label="Bulk country" value={bulkCountry} onChange={e=>{setBulkCountry(e.target.value);setBulkCity('');}}><option value="">Choose country</option>{countries.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Destination<select aria-label="Bulk destination" value={bulkCity} onChange={e=>setBulkCity(e.target.value)}><option value="">Choose destination</option>{cities.filter(c=>c.country_id===bulkCountry).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></>}
      <button type="button" disabled={action==='city'&&!bulkCity} onClick={()=>{
        const patch:ManagerPatch=action==='city'?{city_id:bulkCity}:action==='featured'||action==='unfeatured'?{featured:action==='featured'}:action==='nice'||action==='record'?{classification:action}:{status:action as 'published'|'draft'};
        void mutate(ids,patch);
      }}>Apply to {ids.length} selected</button>
    </fieldset>
    {saving&&<p role="status">Saving selected photos…</p>}{needsReload&&<p role="alert">A save could not be confirmed. <button onClick={()=>window.location.reload()}>Reload persisted photos</button> before making more changes.</p>}
    {!!results.length&&<div role="status"><p>{results.filter(r=>!r.error).length} saved · {results.filter(r=>r.error).length} failed</p><ul>{results.map(r=><li key={r.id} className={r.error?'error':'success'}>{r.filename??r.id}: {r.error??'Saved'}</li>)}</ul></div>}
    {!rows.length&&<p>No photos match these filters.</p>}
    {mode==='table'?<div className="table-wrap"><table className="manager-table"><thead><tr><th>Select</th><th>Preview</th><th>Filename</th><th>Country / Destination</th><th>Status / Classification / Featured</th><th>Caption</th><th>Edit</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td>{selection(row)}</td><td>{preview(row)}</td><td>{row.filename}{row.context==='hotel'&&<small> · Hotel</small>}</td><td><Geography key={`${row.id}:${row.city_id}`} row={row} city={cityOf(row)} countries={countries} cities={cities} busy={busy||overrides[row.id]?.photo===null} mutate={mutate}/></td><td>{controls(row)}</td><td><Caption key={`${row.id}:${row.caption}`} row={row} busy={busy||overrides[row.id]?.photo===null} mutate={mutate}/></td><td><Link prefetch={false} href={`/admin/photos/${row.id}`}>Edit photo</Link></td></tr>)}</tbody></table></div>:
    <div className="admin-photo-grid">{rows.map(row=><article className="panel" key={row.id}>{selection(row)}{preview(row)}<p>{row.filename}</p>{controls(row)}<details><summary>Geography and caption</summary><Geography key={row.city_id} row={row} city={cityOf(row)} countries={countries} cities={cities} busy={busy||overrides[row.id]?.photo===null} mutate={mutate}/><Caption key={row.caption} row={row} busy={busy||overrides[row.id]?.photo===null} mutate={mutate}/></details><Link prefetch={false} href={`/admin/photos/${row.id}`}>Edit photo</Link></article>)}</div>}
  </section>;
}
type Mutation=(ids:string[],patch:ManagerPatch)=>Promise<ManagerResult[]>;
function Caption({row,busy,mutate}:{row:ManagerPhoto;busy:boolean;mutate:Mutation}){
  const [text,setText]=useState(row.caption??'');
  return <form onSubmit={async e=>{e.preventDefault();const result=await mutate([row.id],{caption:text});setText(result[0]?.photo?.caption??row.caption??'');}}><label>Caption<input aria-label={`Caption for ${row.filename}`} value={text} maxLength={2000} disabled={busy} onChange={e=>setText(e.target.value)}/></label><button disabled={busy||text===(row.caption??'')}>Save caption</button></form>;
}
function Geography({row,city,countries,cities,busy,mutate}:{row:ManagerPhoto;city?:CityOption;countries:Country[];cities:CityOption[];busy:boolean;mutate:Mutation}){
  const [country,setCountry]=useState(city?.country_id??'');
  if(row.context==='hotel')return <p>{city?.name??'Unassigned'}{city&&` · ${city.country_name}`}<br/>Geography belongs to its Hotel.</p>;
  return <fieldset disabled={busy}><label>Country<select aria-label={`Country for ${row.filename}`} value={country} onChange={e=>setCountry(e.target.value)}><option value="">Choose country</option>{countries.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Destination<select aria-label={`Destination for ${row.filename}`} value={city?.country_id===country?row.city_id??'':''} onChange={async e=>{if(!e.target.value)return;const result=await mutate([row.id],{city_id:e.target.value});const saved=cities.find(c=>c.id===result[0]?.photo?.city_id);setCountry(saved?.country_id??city?.country_id??'');}}><option value="">Choose destination to save</option>{cities.filter(c=>c.country_id===country).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></fieldset>;
}
