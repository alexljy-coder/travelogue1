'use client';

import Link from 'next/link';
import { useState, type InputHTMLAttributes } from 'react';
import { useRouter } from 'next/navigation';
import { CityChoice } from './city-choice';
import { emptyFormState } from '@/lib/admin/form-state';
import type { CityOption, Country, Hotel } from '@/lib/admin/catalog';
import { classifyPath, scanFiles, type Classification } from '@/lib/photos/model';

type Entry = { id: string; file: File; path: string; classification: Classification | ""; fixed: boolean; status: string; photoId?: string; error?: string };
async function api(operation: string, body: unknown) {
  const response = await fetch(`/admin/photos/api/${operation}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  let result;
  try { result = await response.json(); } catch { throw new Error('The server response could not be confirmed. Refresh import status before retrying.'); }
  if (!response.ok) throw new Error(result.error ?? 'Import request failed. Refresh its status before retrying.');
  return result;
}
export function PhotoImporter({hotels,hotelId,cities,countries}:{hotels:Hotel[];hotelId?:string;cities:CityOption[];countries:Country[]}) {
  const [cityId,setCityId]=useState('');
  const [context,setContext]=useState(hotelId?'hotel':'travel');const [selectedHotel,setSelectedHotel]=useState(hotelId??'');
  const [files, setFiles] = useState<File[]>([]); const [entries, setEntries] = useState<Entry[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<string[]>([]); const [skipped, setSkipped] = useState(0);
  const [batchId, setBatchId] = useState(''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const router = useRouter();
  function selectFiles(selected: File[]) {
    const scan = scanFiles(selected, 'nice');
    setFiles(selected); setEntries(scan.eligible.map((entry) => { const classification = classifyPath(entry.path); const fixed = classification === 'nice' || classification === 'record'; return { ...entry, classification: fixed ? classification : '', fixed, id: crypto.randomUUID(), status: 'Ready' }; }));
    setErrors(scan.errors); setSkipped(scan.skipped.length); setBatchId(crypto.randomUUID()); setMessage(''); setConfirmed(false);
  }
  const needsConfirmation = files.some((file) => !file.webkitRelativePath);
  async function run() {
    if ((context==='travel' && !cityId) || entries.some(entry => !entry.classification)) return;
    setBusy(true); setMessage('');
    const current = [...entries];
    try {
      await api('batch', { id: batchId, source_name: 'Lightroom JPEG export', total: files.length, eligible: entries.length, skipped });
      for (let index = 0; index < current.length; index++) {
        const entry = current[index]; if (entry.status === 'Imported' || entry.status === 'Already imported') continue;
        const update = (patch: Partial<Entry>) => { current[index] = { ...current[index], ...patch }; setEntries([...current]); };
        update({ status: 'Reading eligible JPEG…', error: undefined });
        try {
          // scanFiles excluded Personal BEFORE any arrayBuffer/hash/read or network upload.
          const bytes = await entry.file.arrayBuffer();
          const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((value) => value.toString(16).padStart(2, '0')).join('');
          const prepared = await api('prepare', { id: entry.id, batch_id: batchId, filename: entry.file.name, path: entry.path, classification: entry.classification, city_id: context==='travel'?cityId:null, file_hash: hash, file_size: entry.file.size, context, hotel_id: context==='hotel'?selectedHotel||null:null });
          update({ photoId: prepared.id });
          if (prepared.existing) { update({ status: 'Already imported' }); continue; }
          update({ status: 'Uploading private source…' });
          try {
            const upload = await fetch(prepared.url, { method: 'PUT', body: entry.file, credentials: 'omit', headers: { 'Content-Type': 'image/jpeg' } });
            if (!upload.ok) throw new Error('Source upload failed.');
          } catch {
            let clean = true;
            try { await api('cancel', { id: prepared.id, token: prepared.token }); } catch { clean = false; }
            throw new Error(clean ? 'Source upload failed and was cancelled. Check bucket CORS and retry.' : 'Source upload failed; cleanup is unconfirmed. Check import status before retrying.');
          }
          update({ status: 'Verifying source and generating derivatives…' });
          await api('process', { id: prepared.id, token: prepared.token });
          update({ status: 'Imported' });
        } catch (error) { update({ status: 'Failed', error: error instanceof Error ? error.message : 'Unable to confirm import.' }); }
      }
      await api('finish', { id: batchId, failed: current.some((entry) => entry.status === 'Failed') });
      setMessage(`${current.filter((entry) => entry.status === 'Imported').length} imported; ${current.filter((entry) => entry.status === 'Already imported').length} already existed; ${current.filter((entry) => entry.status === 'Failed').length} failed. New Photos are Draft. Refresh status after uncertain network failures.`);
      router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to start import.'); }
    finally { setBusy(false); router.refresh(); }
  }
  return <section className="editor">
    <p>Import at most 10 Lightroom-exported sRGB JPEGs, full-resolution, up to 80 megapixels and 25 MiB each. Sources remain private; every new Photo is Draft.</p>
    <p>Choose the export root folder to retain <strong>01 Nice / 02 Record Shots / 03 Personal</strong> paths. Personal is skipped before file contents are read. Classify loose files together in the table below.</p>
    {hotelId && <p><strong>Hotel: {hotels.find(h=>h.id===hotelId)?.name}</strong> · Photos will be assigned to this Hotel.</p>}
    <div className="field"><label htmlFor="import-context">Photo context</label><select id="import-context" disabled={!!hotelId||busy||entries.some(e=>e.photoId||e.status!=='Ready')} value={context} onChange={e=>setContext(e.target.value)}><option value="travel">Travel</option><option value="hotel">Hotel</option></select></div>
    {context==='hotel'&&<div className="field"><label htmlFor="import-hotel">Hotel (optional while Draft)</label><select id="import-hotel" disabled={!!hotelId||busy||entries.some(e=>e.photoId||e.status!=='Ready')} value={selectedHotel} onChange={e=>setSelectedHotel(e.target.value)}><option value="">Assign after import</option>{hotels.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>}

    <div className="field"><label htmlFor="import-files">Select JPEG files</label><input id="import-files" type="file" accept="image/jpeg,.jpg,.jpeg" multiple disabled={busy} onChange={(event) => selectFiles(Array.from(event.target.files ?? []))} /></div>
    <div className="field"><label htmlFor="import-folder">Select export folder (supported browsers)</label><input id="import-folder" type="file" multiple disabled={busy} {...({ webkitdirectory: '', directory: '' } as InputHTMLAttributes<HTMLInputElement>)} onChange={(event) => selectFiles(Array.from(event.target.files ?? []))} /></div>
    <div className="drop-area" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (!busy) selectFiles(Array.from(event.dataTransfer.files)); }}>Drop loose JPEGs here. For folders, use the folder picker so paths are preserved.</div>
    {needsConfirmation && <label className="checkbox"><input type="checkbox" checked={confirmed} disabled={busy} onChange={(event) => setConfirmed(event.target.checked)} />These selected loose files contain no Personal photos. Their original folder classification is unavailable.</label>}
    <p>{entries.length} eligible · {skipped} Personal skipped</p>
    {errors.length > 0 && <div role="alert" className="error"><p>Correct the selection before importing:</p><ul>{errors.map((error, index) => <li key={index}>{error}</li>)}</ul></div>}
    {context==='travel' && <fieldset disabled={busy||entries.some(entry=>entry.status!=='Ready')}><legend>Geography for the whole batch</legend><CityChoice formId="import-geography" cities={cities} countries={countries} value={cityId} onChange={setCityId} state={emptyFormState} filterCountry /></fieldset>}
    {entries.length > 0 && <section className="import-batch-table" aria-label="Batch classification">
      <h2>Review your batch</h2>
      <div className="field"><label htmlFor="bulk-classification">Set classification for all editable rows</label>
        <select id="bulk-classification" value="" disabled={busy || !entries.some(entry => !entry.fixed && entry.status === 'Ready')} onChange={event => {
          const classification = event.target.value as Classification | '';
          if (classification) setEntries(rows => rows.map(entry => !entry.fixed && entry.status === 'Ready' ? { ...entry, classification } : entry));
        }}><option value="">Choose Nice or Record</option><option value="nice">Nice</option><option value="record">Record</option></select></div>
      <div className="table-wrap"><table><thead><tr><th scope="col">File</th><th scope="col">Classification</th><th scope="col">Status</th></tr></thead>
        <tbody>{entries.map(entry => <tr key={entry.id}><td>{entry.file.name}</td><td>{entry.fixed ? (entry.classification === 'nice' ? 'Nice' : 'Record') : <select aria-label={`Classification for ${entry.file.name}`} value={entry.classification} disabled={busy || entry.status !== 'Ready'} onChange={event => {
          const classification = event.target.value as Classification | '';
          setEntries(rows => rows.map(row => row.id === entry.id ? { ...row, classification } : row));
        }}><option value="">Choose</option><option value="nice">Nice</option><option value="record">Record</option></select>}</td>
        <td>{entry.status}{entry.photoId && ['Imported','Already imported'].includes(entry.status) && <> · <Link href={`/admin/photos/${entry.photoId}`}>Edit Photo</Link></>}{entry.error && <p className="error">{entry.error}</p>}</td></tr>)}</tbody>
      </table></div></section>}
    <button disabled={busy || !entries.length || (context==='travel' && !cityId) || entries.some(entry => !entry.classification) || !!errors.length || (needsConfirmation && !confirmed)} onClick={run}>{busy ? 'Importing one photo at a time…' : 'Import / retry failed files'}</button>
    {message && <p role="status">{message}</p>}
    <p className="hint">Do not close the page during upload. A lost response does not prove failure; use the import status below. Retrying identical bytes reuses their existing request/Photo, never replaces it.</p>
    <button disabled={busy} onClick={async () => {
      try { const response = await fetch('/admin/photos/storage'); const result = await response.json(); setMessage(result.message ?? result.error ?? 'Connectivity could not be confirmed.'); } catch { setMessage('Unable to check R2 connectivity.'); }
    }}>Check R2 connectivity</button>
  </section>;
}
