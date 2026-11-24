// Isolated UI smoke. Start scripts/preview-fixture.ts with token fixture-import-token.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
const require=createRequire(import.meta.url);
if(!process.env.PLAYWRIGHT_MODULE_PATH)throw new Error('Set PLAYWRIGHT_MODULE_PATH to the installed Playwright package.');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH);
const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const base='http://127.0.0.1:3031';
try{
 const context=await browser.newContext({viewport:{width:390,height:850}});
 const session={access_token:'fixture-import-token',refresh_token:'fixture-refresh',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'fixture@example.invalid',app_metadata:{},user_metadata:{}}};
 await context.addCookies([{name:'sb-127-auth-token',value:'base64-'+Buffer.from(JSON.stringify(session)).toString('base64url'),url:base}]);
 const page=await context.newPage();
 // Deliberately large browser FileReader/WebCrypto inputs; server processing is
 // separately covered by real JPEG/Sharp tests. No object-store traffic leaves here.
 const bytes=Buffer.alloc(5*1024*1024,71),hash=createHash('sha256').update(bytes).digest('hex');
 const calls=[],uploads=[];let prepareId='',mode='success';
 await page.route('https://synthetic-upload.invalid/**',async route=>{
  const headers={'Access-Control-Allow-Origin':base,'Access-Control-Allow-Methods':'PUT','Access-Control-Allow-Headers':'Content-Type'};
  if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
  if(mode==='cancel-uncertain'){await route.abort('failed');return;}
  uploads.push(route.request().postDataBuffer());await route.fulfill({status:200,headers,body:''});
 });
 await page.route('**/admin/photos/api/**',async route=>{
  const operation=route.request().url().split('/').at(-1),data=route.request().postDataJSON();calls.push(operation);
  if((mode==='interrupted'&&operation==='prepare')||(mode==='cancel-uncertain'&&operation==='cancel')){await route.abort('failed');return;}
  if(operation==='batch')await new Promise(resolve=>setTimeout(resolve,300));
  if(operation==='prepare'){
   assert.equal(data.file_hash,hash);assert.equal(data.city_id,'20000000-0000-4000-8000-000000000001');prepareId=data.id;
   await route.fulfill({json:{id:data.id,token:'fixture-token',url:'https://synthetic-upload.invalid/part'}});return;
  }
  await route.fulfill({json:{id:prepareId,ok:true}});
 });
 async function select(){
  await page.goto(base+'/admin/photos/import');
  await page.locator('#import-files').setInputFiles({name:'large.jpg',mimeType:'image/jpeg',buffer:bytes});
  await page.locator('#import-geography-city_id').selectOption('20000000-0000-4000-8000-000000000001');
  await page.locator('#bulk-classification').selectOption('nice');
  await page.getByRole('checkbox',{name:/no Personal photos/}).check();
 }
 await select();await page.getByRole('button',{name:'Import / retry failed files'}).click();
 await page.getByRole('status').filter({hasText:'Starting the import batch'}).waitFor();
 await page.getByRole('status').filter({hasText:'1 imported;'}).waitFor();
 assert.deepEqual(calls,['batch','prepare','process','finish']);assert.equal(uploads.length,1);assert.deepEqual(uploads[0],bytes);
 assert.equal(await page.getByRole('button',{name:'Import / retry failed files'}).isEnabled(),true);
 mode='interrupted';calls.length=0;await select();await page.getByRole('button',{name:'Import / retry failed files'}).click();
 await page.getByRole('status').filter({hasText:'connection could not be confirmed'}).waitFor();
 assert.deepEqual(calls,['batch','prepare']);assert.equal(uploads.length,1);
 assert.equal(await page.getByRole('button',{name:'Import / retry failed files'}).isEnabled(),true);
 mode='cancel-uncertain';calls.length=0;await select();await page.getByRole('button',{name:'Import / retry failed files'}).click();
 await page.getByRole('status').filter({hasText:'cleanup is unconfirmed'}).waitFor();
 assert.deepEqual(calls,['batch','prepare','cancel']);assert.equal(uploads.length,1);
 assert.equal(await page.getByRole('button',{name:'Import / retry failed files'}).isEnabled(),true);
 console.log('Import UI smoke passed: 5 MiB cancellable read/hash, immediate progress, unchanged upload, successful batch and interrupted-request pause. No real R2 writes.');
}finally{await browser.close();}
