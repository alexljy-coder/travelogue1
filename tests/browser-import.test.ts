import assert from 'node:assert/strict';
import { test } from 'node:test';
import { importApi, uploadImportSource, withImportDeadline, ImportWaitError, readImportFile } from '../src/lib/photos/browser-import';

test('a stalled import request or response body is bounded, aborted and does not trigger cleanup/retry',async()=>{
 for(const bodyStalls of [false,true]){
  const calls:string[]=[];let signal:AbortSignal|undefined;
  const fetcher:typeof fetch=async(input,init)=>{calls.push(String(input));signal=init?.signal??undefined;
   if(bodyStalls)return {ok:true,json:()=>new Promise(()=>{})} as Response;
   return new Promise(()=>{});
  };
  await assert.rejects(importApi('process',{id:'test'},{fetcher,timeoutMs:10}),error=>error instanceof ImportWaitError && /Server work may still finish/.test(error.message));
  assert.equal(signal?.aborted,true);assert.deepEqual(calls,['/admin/photos/api/process']);
 }
});
test('metadata network interruption is uncertain and explicit, never false success',async()=>{
 await assert.rejects(importApi('prepare',{}, {fetcher:async()=>{throw new TypeError('Load failed');}}),error=>error instanceof ImportWaitError && /Check Recent import status/.test(error.message));
 await assert.rejects(importApi('batch',{}, {fetcher:async()=>new Response('not JSON')}),/could not be confirmed/);
 await assert.rejects(importApi('prepare',{}, {fetcher:async()=>Response.json({error:'Choose City'},{status:400})}),/Choose City/);
});
test('successful metadata and private source upload preserve the existing transport contract',async()=>{
 const calls:{url:string;init?:RequestInit}[]=[];
 const fetcher:typeof fetch=async(input,init)=>{calls.push({url:String(input),init});return Response.json({id:'same-photo'});};
 assert.deepEqual(await importApi('prepare',{city_id:'same-city'},{fetcher}),{id:'same-photo'});
 const file=new File(['unchanged source'],'x.jpg',{type:'image/jpeg'});
 await uploadImportSource('https://synthetic-upload.invalid/part',file,{fetcher});
 assert.equal(calls[1].init?.body,file);assert.equal(calls[1].init?.method,'PUT');assert.equal(calls[1].init?.credentials,'omit');
 assert.equal(calls[0].init?.body,JSON.stringify({city_id:'same-city'}));
});
test('a stalled source upload aborts, allowing the caller to run existing multipart cancellation',async()=>{
 let signal:AbortSignal|undefined;
 const fetcher:typeof fetch=async(_input,init)=>{signal=init?.signal??undefined;return new Promise(()=>{});};
 await assert.rejects(uploadImportSource('https://synthetic-upload.invalid/part',new File(['x'],'x.jpg'),{fetcher,timeoutMs:10}),/upload took too long/);
 assert.equal(signal?.aborted,true);
});
test('a stalled local file read is aborted and returns control without reading another file',async()=>{
 const original=globalThis.FileReader;
 let aborts=0,reads=0;
 class StalledReader {
  onload:unknown=null;onerror:unknown=null;onabort:(()=>void)|null=null;
  readAsArrayBuffer(){reads++;}
  abort(){aborts++;this.onabort?.();}
 }
 Object.defineProperty(globalThis,'FileReader',{value:StalledReader,configurable:true,writable:true});
 try{
  await assert.rejects(withImportDeadline(signal=>readImportFile(new File(['x'],'x.jpg'),signal),10,'Local file stalled'),/Local file stalled/);
  assert.equal(aborts,1);assert.equal(reads,1);
 }finally{if(original)globalThis.FileReader=original;else Reflect.deleteProperty(globalThis,'FileReader');}
});
