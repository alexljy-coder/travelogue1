// Browser-only waiting boundaries. Aborting a response does not roll back server work.
export class ImportWaitError extends Error {}
export async function withImportDeadline<T>(work:(signal:AbortSignal)=>Promise<T>,ms:number,message:string):Promise<T> {
  const controller=new AbortController();
  let timer:ReturnType<typeof setTimeout>;
  const timeout=new Promise<never>((_,reject)=>{
    timer=setTimeout(()=>{reject(new ImportWaitError(message));controller.abort();},ms);
  });
  try { return await Promise.race([work(controller.signal),timeout]); }
  finally { clearTimeout(timer!); }
}
export function readImportFile(file:File,signal:AbortSignal):Promise<ArrayBuffer> {
  return new Promise((resolve,reject)=>{
    // FileReader can be aborted when a local/iCloud/external-drive read stalls.
    const reader=new FileReader();
    const cleanup=()=>{signal.removeEventListener('abort',abort);reader.onload=null;reader.onerror=null;reader.onabort=null;};
    const fail=()=>{cleanup();reject(new Error('The browser could not read this JPEG. Download/copy it to a local folder, select it again and retry.'));};
    const abort=()=>{try{reader.abort();}catch{/* The timeout still settles this read. */}fail();};
    reader.onload=()=>{const bytes=reader.result;cleanup();if(bytes instanceof ArrayBuffer)resolve(bytes);else reject(new Error('The JPEG could not be read. Select it again.'));};
    reader.onerror=fail;reader.onabort=fail;
    if(signal.aborted){fail();return;}
    signal.addEventListener('abort',abort,{once:true});
    try{reader.readAsArrayBuffer(file);}catch{fail();}
  });
}
export async function hashImportFile(file:File) {
  const bytes=await withImportDeadline(signal=>readImportFile(file,signal),30_000,'Reading the JPEG took too long. Download/copy it to a local folder and select it again. No upload was started for this file.');
  const hash=await withImportDeadline(()=>crypto.subtle.digest('SHA-256',bytes),30_000,'The JPEG checksum could not finish. No upload was started for this file. Select it again or try another browser.');
  return Array.from(new Uint8Array(hash),value=>value.toString(16).padStart(2,'0')).join('');
}
const operationNames:Record<string,string>={batch:'Starting the batch',prepare:'Preparing the upload',process:'Processing the photograph',finish:'Finishing the batch',cancel:'Cancelling the upload'};
export async function importApi(operation:string,body:unknown,options:{fetcher?:typeof fetch;timeoutMs?:number}={}) {
  return withImportDeadline(async(signal)=>{
    let response:Response;
    try { response=await (options.fetcher??fetch)(`/admin/photos/api/${operation}`,{method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}); }
    catch { throw new ImportWaitError('The import connection could not be confirmed. Server work may still finish. Check Recent import status before retrying.'); }
    let result;
    try{result=await response.json();}catch{throw new ImportWaitError('The server response could not be confirmed. Check Recent import status before retrying.');}
    if(!result || typeof result!=='object')throw new ImportWaitError('The server response could not be confirmed. Check Recent import status before retrying.');
    if(!response.ok)throw new Error(result.error??'Import failed. Check Recent import status before retrying.');
    return result;
  },options.timeoutMs??(operation==='process'?150_000:45_000),`${operationNames[operation]??'The import request'} took too long. Server work may still finish. Check Recent import status before retrying; do not delete the Photo or its files manually.`);
}
export async function uploadImportSource(url:string,file:File,options:{fetcher?:typeof fetch;timeoutMs?:number}={}) {
  await withImportDeadline(async(signal)=>{
    const response=await (options.fetcher??fetch)(url,{method:'PUT',body:file,signal,credentials:'omit',headers:{'Content-Type':'image/jpeg'}});
    if(!response.ok)throw new Error('Source upload failed.');
  },options.timeoutMs??120_000,'The source upload took too long.');
}
