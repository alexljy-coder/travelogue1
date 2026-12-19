// Disposable LOCAL_FIXTURE_WORLD=1 preview only. No hosted writes or real R2 reads.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
if(!process.env.PLAYWRIGHT_MODULE_PATH)throw new Error('Set PLAYWRIGHT_MODULE_PATH to the installed Playwright package.');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH),sharp=require('sharp');
const landscape=await sharp({create:{width:1200,height:800,channels:3,background:'#a9a393'}}).webp().toBuffer();
const portrait=await sharp({create:{width:800,height:1200,channels:3,background:'#8a938b'}}).webp().toBuffer();
const panoramic=await sharp({create:{width:2400,height:800,channels:3,background:'#a3938a'}}).webp().toBuffer();
const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const base='http://127.0.0.1:3031',first='70000000-0000-4000-8000-000000000100',second='70000000-0000-4000-8000-000000000101';
async function images(context,requests){await context.route(/\/photos\/[^/]+\/image\/(tiny|thumbnail|medium|large)(\?.*)?$/,route=>{const url=route.request().url();requests.push(url);return route.fulfill({status:200,contentType:'image/webp',body:url.includes(second)||url.includes('000000000110')?portrait:url.includes('000000000120')?panoramic:landscape});});}
try{
 for(const width of [1440,768,390,320]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),requests=[];await images(context,requests);const page=await context.newPage();
  assert.equal((await page.goto(base+'/world?view=grid')).status(),200);await page.getByRole('link',{name:'WORLD',exact:true}).waitFor();
  assert.equal(await page.locator('[aria-label="Featured photography"]').count(),0);
  assert.deepEqual(await page.locator('.world-grid h2').allTextContents(),['Found Along Athens','Found Along Berlin','Found Along Kaunas','Found Along London']);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.equal(await page.locator('.world-grid').evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(' ').length),width>1000?3:width>600?2:1);
  assert.equal(await page.locator('.world-cover[data-rotating="true"]').count(),0);
  const frames=await page.locator('.world-cover').evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {width:r.width,height:r.height};}));
  assert.ok(frames.every(frame=>Math.abs(frame.width/frame.height-4/3)<0.01),'Every World cover has a fixed 4:3 frame');
  assert.ok(frames.every(frame=>Math.abs(frame.height-frames[0].height)<1),'City cover heights align');
  assert.ok(await page.locator('.world-cover img').evaluateAll(nodes=>nodes.every(node=>getComputedStyle(node).objectFit==='cover'&&getComputedStyle(node).objectPosition==='50% 50%')));
  const columns=width>1000?3:width>600?2:1;
  const titles=await page.locator('.world-grid h2').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().top));
  const subtitles=await page.locator('.world-grid .city-directory-card > p').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().top));
  for(let i=1;i<columns;i++){assert.ok(Math.abs(titles[i]-titles[0])<1);assert.ok(Math.abs(subtitles[i]-subtitles[0])<1);}
  await page.screenshot({path:`/tmp/world-index-${width}.png`,fullPage:true});
  await page.locator('.city-directory-card').first().click();await page.waitForURL(base+'/world/wc/athens');await page.locator('h1').filter({hasText:'Found Along Athens'}).waitFor();
  assert.equal(new URL(page.url()).pathname,'/world/wc/athens');
  assert.equal(await page.locator('.world-cover').count(),0,'Fixed World frames must not enter City galleries');
  const cityImage=page.locator('main img').first();await cityImage.waitFor();
  const dimensions=await cityImage.evaluate(node=>({width:node.getBoundingClientRect().width,height:node.getBoundingClientRect().height,naturalWidth:node.naturalWidth,naturalHeight:node.naturalHeight}));
  assert.ok(Math.abs(dimensions.width/dimensions.height-dimensions.naturalWidth/dimensions.naturalHeight)<0.02,'City gallery keeps original photograph proportions');
  const photoIds=await page.locator('main img').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('src').split('/')[2]));assert.equal(new Set(photoIds).size,photoIds.length);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  if(width===1440){
   for(const [path,destination]of [['/photos','/world'],['/photos?page=2','/world?page=2'],['/photos/wc/athens?page=2','/world/wc/athens?page=2']]){
    const r=await context.request.get(base+path,{maxRedirects:0});assert.equal(r.status(),308);assert.equal(r.headers().location,destination);
   }
   for(const path of ['/photos/wc/missing-city','/world/wc/missing-city','/world/not-valid/invalid'])assert.equal((await context.request.get(base+path)).status(),404);
   await page.goto(base+'/');assert.equal(await page.locator('.archive-home .archive-opening').count(),0);assert.equal(await page.locator('.homepage-map').count(),1);await page.locator('#selected-heading').waitFor();
   for(const path of ['/singapore','/hotels','/trips','/trips/published-trip'])assert.equal((await context.request.get(base+path)).status(),200);
  }
  await page.screenshot({path:`/tmp/world-city-${width}.png`,fullPage:true});await context.close();console.log(width+'px layout, city navigation and reduced motion passed');
 }
 const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'no-preference'}),requests=[];await images(context,requests);const page=await context.newPage();
 await page.goto(base+'/world?view=grid');await page.waitForFunction(()=>document.querySelector('.world-cover')?.dataset.rotating==='true');
 assert.ok(!requests.some(url=>url.includes(second)),'Additional cover must wait for rotation');
 const height=await page.locator('.world-cover').first().evaluate(node=>node.getBoundingClientRect().height);
 await page.waitForFunction(id=>document.querySelector('.world-cover [data-visible="true"] img')?.getAttribute('src')?.includes(id),second,{timeout:11000});
 await page.waitForTimeout(800);assert.ok(requests.some(url=>url.includes(second)));
 assert.equal(await page.locator('.world-cover').first().evaluate(node=>node.getBoundingClientRect().height),height);
 await page.locator('main').evaluate(node=>{node.style.paddingTop='1800px';});
 await page.waitForFunction(()=>document.querySelector('.world-cover')?.dataset.rotating==='false');const paused=requests.length;await page.waitForTimeout(8200);assert.equal(requests.length,paused);
 await page.emulateMedia({reducedMotion:'reduce'});await page.locator('main').evaluate(node=>{node.style.paddingTop='';});await page.waitForTimeout(8200);assert.equal(requests.length,paused);
 assert.equal(await page.locator('.world-cover-frame').first().evaluate(node=>getComputedStyle(node).transitionDuration),'0s');
 await context.route(new RegExp('/photos/'+first+'/image/'),route=>route.fulfill({status:404,body:'Not found'}));
 await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForTimeout(8500);
 assert.ok((await page.locator('.world-cover').first().locator('[data-visible="true"] img').getAttribute('src')).includes(second));
 assert.equal(await page.locator('.world-cover').first().locator(`img[src*="${first}"]`).count(),0);
 await context.close();console.log('Rotation, lazy additional image, stable frame, offscreen pause, live reduced-motion change and failed/withdrawn image rejection passed.');
}finally{await browser.close();}
