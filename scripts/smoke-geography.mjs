// LOCAL_FIXTURE_GEOGRAPHY=1, LOCAL_FIXTURE_WORLD=1; no hosted/R2 writes.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH);
const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const base='http://127.0.0.1:3031',fixture='http://127.0.0.1:54329';
const kaunas='20000000-0000-4000-8000-000000000020',manual='20000000-0000-4000-8000-000000000023';
try{
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 const session={access_token:'fixture-edit-token',refresh_token:'fixture-refresh',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'fixture@example.invalid',app_metadata:{},user_metadata:{}}};
 await context.addCookies([{name:'sb-127-auth-token',value:'base64-'+Buffer.from(JSON.stringify(session)).toString('base64url'),url:base}]);
 const page=await context.newPage();let lookupAction='';
 page.on('request',request=>{if(request.method()==='POST'&&request.headers()['content-type']?.startsWith('text/plain'))lookupAction=request.headers()['next-action']??lookupAction;});
 async function city(id){const response=await context.request.get(`${fixture}/rest/v1/cities?select=id,latitude,longitude,coordinate_source,geonames_id&id=eq.${id}`,{headers:{Authorization:'Bearer fixture-edit-token',accept:'application/vnd.pgrst.object+json'}});assert.equal(response.status(),200);return response.json();}
 const saved=async()=>{await page.getByRole('status').filter({hasText:'1 saved · 0 failed'}).waitFor();await page.waitForFunction(()=>!document.querySelector('button').disabled);};
 await page.goto(base+'/admin/cities');
 await page.getByRole('button',{name:'Look up missing coordinates on this page',exact:true}).click();
 await page.getByRole('heading',{name:'Review geographical suggestions'}).waitFor();
 assert.equal((await city(kaunas)).latitude,null,'Lookup must not write');
 const kaunasChoice=page.getByRole('checkbox',{name:'Approve Kaunas (LT)',exact:true});assert.equal(await kaunasChoice.isChecked(),true);
 assert.equal(await page.getByRole('checkbox',{name:'Approve London (GB)',exact:true}).isDisabled(),true);
 assert.equal(await page.getByRole('checkbox',{name:'Approve Unmatched Atlantis (LT)',exact:true}).isDisabled(),true);
 await page.getByRole('button',{name:'Approve 1 selected destinations',exact:true}).click();await saved();
 const approved=await city(kaunas);assert.equal(approved.coordinate_source,'geonames');assert.equal(Number(approved.geonames_id),598316);
 assert.equal((await city(manual)).latitude,51.5);
 const candidate=page.getByLabel('Candidate for London',{exact:true});await candidate.selectOption('2643743');
 await page.getByRole('button',{name:'Approve 1 selected destinations',exact:true}).click();await saved();
 await page.getByText('Manual coordinates for Manual Point',{exact:true}).click();
 await page.getByLabel('Latitude for Manual Point',{exact:true}).fill('52');
 assert.equal(await page.getByRole('button',{name:'Save manual coordinates for Manual Point',exact:true}).isDisabled(),true);
 await page.getByRole('checkbox',{name:'Explicitly replace or clear existing coordinates',exact:true}).check();
 await page.getByRole('button',{name:'Save manual coordinates for Manual Point',exact:true}).click();await saved();assert.equal((await city(manual)).latitude,52);
 await page.getByRole('link',{name:'Show missing coordinates',exact:true}).click();await page.waitForURL('**missing=1');
 await page.getByRole('button',{name:'Look up Kaunas',exact:true}).waitFor(); // WC synthetic Kaunas remains missing.
 assert.equal(await page.getByRole('button',{name:'Look up Manual Point',exact:true}).count(),0);
 for(const width of [1440,768,390,320]){await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`City manager overflow ${width}`);}
 await page.setViewportSize({width:1440,height:900});await page.goto(base+'/admin/photos/import');
 await page.locator('#import-files').setInputFiles({name:'held-batch.jpg',mimeType:'image/jpeg',buffer:Buffer.alloc(2000,5)});
 await page.locator('#bulk-classification').selectOption('nice');await page.getByRole('checkbox',{name:/no Personal photos/}).check();
 await page.getByText('Create a Destination',{exact:true}).click();
 // Existing countries hide the optional new-country inputs; find by city-name input.
 const form=page.locator('form').filter({has:page.getByLabel('Destination name (required)',{exact:true})});
 await form.locator('select[name="country_id"]').selectOption('10000000-0000-4000-8000-000000000006');
 await page.getByLabel('Destination name (required)',{exact:true}).fill('München');
 await page.getByText('One exact country-matched suggestion selected.',{exact:false}).waitFor();
 assert.ok(Number(await page.getByLabel('Destination latitude (optional)',{exact:true}).inputValue())>40);
 await page.getByRole('button',{name:'Create or select Destination',exact:true}).click();
 await page.getByRole('status').filter({hasText:'Destination ready and selected above'}).waitFor();
 assert.equal(await page.getByLabel('Classification for held-batch.jpg',{exact:true}).inputValue(),'nice');
 assert.ok(await page.locator('#import-geography-city_id').inputValue());
 assert.equal(await page.getByRole('button',{name:'Import / retry failed files',exact:true}).isEnabled(),true);
 // Simulate only the lookup action failing. Multipart City creation remains live.
 await page.route('**/admin/photos/import',async route=>{const req=route.request();if(req.method()==='POST'&&req.headers()['content-type']?.startsWith('text/plain')&&req.postData()?.includes('Offline Lookup'))await route.abort('failed');else await route.continue();});
 await page.getByLabel('Destination name (required)',{exact:true}).fill('Offline Lookup');
 await page.getByRole('status').filter({hasText:'Lookup unavailable'}).waitFor();
 await page.getByRole('button',{name:'Leave coordinates empty',exact:true}).click();
 await page.getByRole('button',{name:'Create or select Destination',exact:true}).click();
 await page.getByRole('status').filter({hasText:'Destination ready and selected above'}).waitFor();
 assert.equal(await page.getByLabel('Classification for held-batch.jpg',{exact:true}).inputValue(),'nice');
 await page.waitForFunction(()=>document.querySelector('#import-geography-city_id')?.selectedOptions[0]?.textContent?.includes('Offline Lookup'));
 const offlineId=await page.locator('#import-geography-city_id').inputValue();assert.equal((await city(offlineId)).latitude,null);
 const anonymous=await browser.newContext();const response=await anonymous.request.post(base+'/admin/cities',{headers:{Origin:base,'Next-Action':lookupAction,'Content-Type':'text/plain;charset=UTF-8'},data:JSON.stringify([{name:'Kaunas',countryCode:'LT'}]),maxRedirects:0});assert.ok([200,303,307].includes(response.status()));assert.match(response.headers()['x-action-redirect']??response.headers().location??'',/\/admin\/login/);assert.ok(!((await response.text()).includes('598316')));
 await anonymous.close();
 console.log('Geography browser smoke passed: review-only lookup, bulk unique approval, explicit ambiguous choice, manual replacement guard, missing filter, responsive layouts, inline importer creation/batch preservation, lookup failure fallback and anonymous rejection.');
}finally{await browser.close();}
