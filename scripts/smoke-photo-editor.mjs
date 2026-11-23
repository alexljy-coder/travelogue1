// Run only against scripts/preview-fixture.ts with LOCAL_FIXTURE_PHOTO_EDIT=1.
// Requires an installed Playwright module path; no hosted credentials or R2 writes.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
if(!process.env.PLAYWRIGHT_MODULE_PATH) throw new Error('Set PLAYWRIGHT_MODULE_PATH to the installed Playwright package.');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH);
const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const base='http://127.0.0.1:3031',fixture='http://127.0.0.1:54329';
const id='70000000-0000-4000-8000-000000000001',hotelPhoto='70000000-0000-4000-8000-000000000003';
const city='20000000-0000-4000-8000-000000000001',nextCity='20000000-0000-4000-8000-000000000002';
try{
 const context=await browser.newContext();
 const token='fixture-edit-token';
 const session={access_token:token,refresh_token:'fixture-refresh',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'fixture@example.invalid',app_metadata:{},user_metadata:{}}};
 await context.addCookies([{name:'sb-127-auth-token',value:'base64-'+Buffer.from(JSON.stringify(session)).toString('base64url'),url:base}]);
 const page=await context.newPage();
 const status=()=>page.locator('#photo-editor-status');
 const classification=()=>page.locator('#photo-editor-classification');
 const citySelect=()=>page.locator('#photo-editor-city_id');
 async function row(photoId=id){const response=await context.request.get(`${fixture}/rest/v1/photos?select=id,status,city_id,classification,caption,description,editorial_order&id=eq.${photoId}`,{headers:{Authorization:`Bearer ${token}`,accept:'application/vnd.pgrst.object+json'}});assert.equal(response.status(),200);return response.json();}
 async function save(){const response=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().startsWith(base+'/admin/photos/'));await page.getByRole('button',{name:'Save Photo',exact:true}).click();assert.equal((await response).status(),200);await page.getByRole('button',{name:'Save Photo',exact:true}).waitFor();await page.waitForFunction(()=>!document.querySelector('button[form="photo-editor"]').disabled);}
 async function expectValue(selector,value){await page.waitForFunction(({selector,value})=>document.querySelector(selector)?.value===value,{selector,value});}
 await page.goto(`${base}/admin/photos/${id}`);
 await status().selectOption('draft');await save();await expectValue('#photo-editor-status','draft');
 await status().selectOption('published');await page.locator('#photo-editor-caption').fill('Browser saved caption');await save();
 await expectValue('#photo-editor-status','published');assert.equal((await row()).status,'published');
 assert.equal(await page.locator('#photo-editor-caption').inputValue(),'Browser saved caption');
 const anonymous=await browser.newContext();const publicPage=await anonymous.newPage();
 assert.equal((await publicPage.goto(`${base}/photos/${id}`)).status(),200);
 await status().selectOption('draft');await save();await expectValue('#photo-editor-status','draft');assert.equal((await row()).status,'draft');
 assert.equal((await publicPage.goto(`${base}/photos/${id}`)).status(),404);
 await classification().selectOption('record');
 await page.locator('#photo-editor-city_id-country').selectOption('10000000-0000-4000-8000-000000000002');await citySelect().selectOption(nextCity);
 await page.locator('#photo-editor-description').fill('Saved description');await save();
 await expectValue('#photo-editor-classification','record');await expectValue('#photo-editor-city_id',nextCity);
 let stored=await row();assert.equal(stored.city_id,nextCity);assert.equal(stored.classification,'record');assert.equal(stored.description,'Saved description');
 await page.reload();await expectValue('#photo-editor-classification','record');await expectValue('#photo-editor-city_id',nextCity);
 // Fixture-only SQL trigger rejects this otherwise valid update.
 await page.locator('#photo-editor-caption').fill('Reject photo edit fixture');await save();
 await page.locator('p[role=alert]').waitFor();assert.equal(await page.locator('#photo-editor-caption').inputValue(),'Reject photo edit fixture');assert.notEqual((await row()).caption,'Reject photo edit fixture');
 await page.locator('#photo-editor-caption').fill('Valid recovered caption');await citySelect().selectOption('');await status().selectOption('published');await save();
 await page.getByText('Choose a City before publishing.',{exact:true}).waitFor();assert.equal((await row()).status,'draft');assert.equal((await row()).city_id,nextCity);
 await page.locator('#photo-editor-city_id-country').selectOption('10000000-0000-4000-8000-000000000001');await citySelect().selectOption(city);await classification().selectOption('nice');await save();
 await expectValue('#photo-editor-status','published');assert.equal((await row()).city_id,city);
 await page.goto(`${base}/admin/photos/${hotelPhoto}`);await status().selectOption('draft');await save();await expectValue('#photo-editor-status','draft');
 await status().selectOption('published');await save();await expectValue('#photo-editor-status','published');assert.equal((await row(hotelPhoto)).city_id,null);
 stored=await row();assert.equal(stored.status,'published');
 await anonymous.close();
 console.log('Photo editor browser regression passed: publish/draft, City, Nice/Record, metadata, visible SQL/validation errors, reload, Hotel and public withdrawal.');
}finally{await browser.close();}
