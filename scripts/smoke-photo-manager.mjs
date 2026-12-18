// Disposable fixture only; start with LOCAL_FIXTURE_MANAGER=1,
// LOCAL_FIXTURE_PHOTO_EDIT=1 and token fixture-edit-token. No hosted writes.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH);
const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const base='http://127.0.0.1:3031';
try{
 const context=await browser.newContext();
 const session={access_token:'fixture-edit-token',refresh_token:'fixture-refresh',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'fixture@example.invalid',app_metadata:{},user_metadata:{}}};
 await context.addCookies([{name:'sb-127-auth-token',value:'base64-'+Buffer.from(JSON.stringify(session)).toString('base64url'),url:base}]);
 const page=await context.newPage();
 // Private thumbnails use synthetic bytes only for these presentation checks.
 await page.route('**/admin/photos/*/image/**',route=>route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#ddd"/></svg>'}));
 await page.goto(base+'/admin/photos?size=30&filename=manager-');
 await page.getByRole('checkbox',{name:'Select manager-64.jpg',exact:true}).check();
 await page.getByRole('button',{name:'Grid view',exact:true}).click();
 assert.equal(await page.getByRole('checkbox',{name:'Select manager-64.jpg',exact:true}).isChecked(),true);
 await page.getByRole('button',{name:'Table view',exact:true}).click();
 assert.equal(await page.getByRole('checkbox',{name:'Select manager-64.jpg',exact:true}).isChecked(),true);
 await page.getByRole('checkbox',{name:'Select all on this page',exact:true}).check();
 assert.equal(await page.getByRole('checkbox',{name:/^Select manager/}).count(),30);
 assert.equal(await page.getByRole('checkbox',{name:/^Select manager/}).evaluateAll(nodes=>nodes.filter(n=>n.checked).length),30);
 await page.getByRole('link',{name:'Next',exact:true}).click();await page.waitForURL('**page=2');await page.getByRole('checkbox',{name:'Select manager-34.jpg',exact:true}).waitFor();
 assert.equal(await page.getByRole('checkbox',{name:/^Select manager/}).evaluateAll(nodes=>nodes.filter(n=>n.checked).length),0);
 await page.goto(base+'/admin/photos?size=100&filename=manager-');
 assert.equal(await page.getByRole('checkbox',{name:/^Select manager/}).count(),65);
 const normal='manager-01.jpg',missing='manager-unassigned.jpg';
 async function waitSaved(text='1 saved · 0 failed'){await page.getByRole('status').filter({hasText:text}).waitFor();await page.waitForFunction(()=>!document.querySelector('.manager-filters button').disabled);}
 await page.getByLabel(`Status for ${normal}`,{exact:true}).selectOption('published');await waitSaved();
 await page.reload();assert.equal(await page.getByLabel(`Status for ${normal}`,{exact:true}).inputValue(),'published');
 if(await page.getByLabel(`Featured for ${normal}`,{exact:true}).isChecked()){await page.getByLabel(`Featured for ${normal}`,{exact:true}).click();await waitSaved();}
 if(await page.getByLabel(`Classification for ${normal}`,{exact:true}).inputValue()!=='nice'){await page.getByLabel(`Classification for ${normal}`,{exact:true}).selectOption('nice');await waitSaved();}
 await page.getByLabel(`Featured for ${normal}`,{exact:true}).click();await waitSaved();assert.equal(await page.getByLabel(`Featured for ${normal}`,{exact:true}).isChecked(),true);
 await page.getByLabel(`Classification for ${normal}`,{exact:true}).selectOption('record');await waitSaved();assert.equal(await page.getByLabel(`Featured for ${normal}`,{exact:true}).isChecked(),false);
 await page.getByLabel(`Status for ${normal}`,{exact:true}).selectOption('draft');await waitSaved();
 await page.getByRole('checkbox',{name:`Select ${normal}`,exact:true}).check();
 await page.getByRole('checkbox',{name:`Select ${missing}`,exact:true}).check();
 await page.getByRole('button',{name:'Apply to 2 selected',exact:true}).click();await waitSaved('1 saved · 1 failed');
 await page.getByRole('status').filter({hasText:'Choose a City before publishing'}).waitFor();
 assert.equal(await page.getByLabel(`Status for ${missing}`,{exact:true}).inputValue(),'draft');
 const caption=page.getByLabel(`Caption for ${normal}`,{exact:true});const previousCaption=await caption.inputValue();await caption.fill('Reject photo edit fixture');
 await caption.locator('xpath=ancestor::form').getByRole('button',{name:'Save caption'}).click();await waitSaved('0 saved · 1 failed');assert.equal(await caption.inputValue(),previousCaption);
 const captionText=`Manager persisted caption ${Date.now()}`;await caption.fill(captionText);await caption.locator('xpath=ancestor::form').getByRole('button',{name:'Save caption'}).click();await waitSaved();await page.reload();assert.equal(await caption.inputValue(),captionText);
 await page.getByLabel(`Country for ${normal}`,{exact:true}).selectOption('10000000-0000-4000-8000-000000000002');
 await page.getByLabel(`City for ${normal}`,{exact:true}).selectOption('20000000-0000-4000-8000-000000000002');await waitSaved();
 await page.reload();assert.equal(await page.getByLabel(`City for ${normal}`,{exact:true}).inputValue(),'20000000-0000-4000-8000-000000000002');
 await page.getByRole('checkbox',{name:`Select ${normal}`,exact:true}).check();await page.getByRole('checkbox',{name:`Select ${missing}`,exact:true}).check();
 const bulk=page.getByLabel('Bulk action',{exact:true});
 await bulk.selectOption('city');await page.getByRole('group',{name:'Selected photos'}).getByLabel('Bulk country',{exact:true}).selectOption('10000000-0000-4000-8000-000000000002');
 await page.getByRole('group',{name:'Selected photos'}).getByLabel('Bulk destination',{exact:true}).selectOption('20000000-0000-4000-8000-000000000002');
 await page.getByRole('button',{name:'Apply to 2 selected'}).click();await waitSaved('2 saved · 0 failed');
 for(const action of ['nice','draft','published','featured','record']){await bulk.selectOption(action);await page.getByRole('button',{name:'Apply to 2 selected'}).click();await waitSaved('2 saved · 0 failed');}
 assert.equal(await page.getByLabel(`Classification for ${missing}`,{exact:true}).inputValue(),'record');assert.equal(await page.getByLabel(`Featured for ${normal}`,{exact:true}).isChecked(),false);
 for(const width of [1440,768,390,320]){
  await page.setViewportSize({width,height:900});await page.getByRole('button',{name:'Grid view',exact:true}).click();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Grid overflow ${width}`);
  await page.getByRole('button',{name:'Table view',exact:true}).click();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Table viewport overflow ${width}`);
 }
 await page.getByLabel('Country filter',{exact:true}).selectOption('10000000-0000-4000-8000-000000000002');
 await page.getByRole('button',{name:'Apply filters',exact:true}).click();
 assert.equal(await page.getByRole('checkbox',{name:/^Select manager/}).count(),2);
 assert.equal(await page.getByRole('checkbox',{name:/^Select manager/}).evaluateAll(nodes=>nodes.filter(n=>n.checked).length),0);
 console.log('Photo Manager smoke passed: table/grid selection, current-page selection, pagination, filters, inline saves/rollback, mixed bulk publication and 1440/768/390/320px overflow.');
}finally{await browser.close();}
