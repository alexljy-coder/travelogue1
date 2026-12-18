// Local fixture + mocked per-file R2/API transport. Real SQL/Sharp rollback is
// covered separately in ingestion.test.ts. Never contacts a production bucket.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH);
const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const base='http://127.0.0.1:3031';
try{
 const context=await browser.newContext();
 const session={access_token:'fixture-edit-token',refresh_token:'fixture-refresh',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'fixture@example.invalid',app_metadata:{},user_metadata:{}}};
 await context.addCookies([{name:'sb-127-auth-token',value:'base64-'+Buffer.from(JSON.stringify(session)).toString('base64url'),url:base}]);
 const page=await context.newPage();
 let active=0,maximum=0,batches=0,retry=false;
 const prepares=[],uploads=[],completed=new Set();
 await page.route('https://synthetic-upload.invalid/**',async route=>{
  const headers={'Access-Control-Allow-Origin':base,'Access-Control-Allow-Methods':'PUT','Access-Control-Allow-Headers':'Content-Type'};
  if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
  uploads.push(route.request().url());await route.fulfill({status:200,headers,body:''});
 });
 await page.route('**/admin/photos/api/**',async route=>{
  const operation=route.request().url().split('/').at(-1),data=route.request().postDataJSON();
  if(operation==='batch'){batches++;assert.equal(data.eligible,30);await new Promise(r=>setTimeout(r,100));}
  if(operation==='prepare'){
   assert.equal(data.city_id,'20000000-0000-4000-8000-000000000001');prepares.push(data);active++;maximum=Math.max(maximum,active);
   await route.fulfill({json:{id:data.id,token:'fixture-token',url:`https://synthetic-upload.invalid/${data.id}`}});return;
  }
  if(operation==='process'){
   await new Promise(r=>setTimeout(r,30));active--;
   const request=prepares.find(p=>p.id===data.id);
   if(request.filename==='batch-7.jpg'&&!retry){await route.fulfill({status:400,json:{error:'Synthetic recoverable processing failure'}});return;}
   completed.add(data.id);
  }
  await route.fulfill({json:{ok:true}});
 });
 await page.goto(base+'/admin/photos/import');
 const files=Array.from({length:31},(_,n)=>({name:`batch-${n}.jpg`,mimeType:'image/jpeg',buffer:Buffer.alloc(2000,n)}));
 await page.locator('#import-files').setInputFiles(files);await page.getByRole('alert').filter({hasText:'at most 30'}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Import / retry failed files'}).isDisabled(),true);
 await page.locator('#import-files').setInputFiles(files.slice(0,30));
 await page.locator('#import-geography-city_id').selectOption('20000000-0000-4000-8000-000000000001');
 await page.locator('#bulk-classification').selectOption('nice');await page.getByLabel('Classification for batch-1.jpg',{exact:true}).selectOption('record');
 await page.getByRole('checkbox',{name:/no Personal photos/}).check();
 // Two same-tick activations exercise the synchronous duplicate-submit guard.
 await page.getByRole('button',{name:'Import / retry failed files'}).evaluate(button=>{button.click();button.click();});
 await page.getByRole('status').filter({hasText:'29 imported; 0 already existed; 1 failed'}).waitFor();
 assert.equal(batches,1);assert.equal(prepares.length,30);assert.equal(completed.size,29);assert.equal(maximum,3);assert.equal(active,0);
 assert.equal(prepares.filter(p=>p.classification==='record').length,1);assert.equal(uploads.length,30);
 retry=true;await page.getByRole('button',{name:'Import / retry failed files'}).click();
 await page.getByRole('status').filter({hasText:'30 imported; 0 already existed; 0 failed'}).waitFor();
 assert.equal(prepares.length,31);assert.equal(prepares.at(-1).filename,'batch-7.jpg');assert.equal(completed.size,30);assert.equal(uploads.length,31);assert.equal(active,0);
 for(const width of [1440,768,390,320]){await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Import overflow at ${width}`);}
 console.log('30-file browser smoke passed: oversized selection rejected, one City, mixed classification, at most 3 active files, progress, partial success, failed-only retry, double-submit guard and responsive overflow.');
}finally{await browser.close();}
