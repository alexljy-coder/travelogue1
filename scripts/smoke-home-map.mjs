// Disposable local MAP/WORLD fixture only; no hosted reads/writes.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH),sharp=require('sharp');
const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--enable-webgl']});
const base='http://127.0.0.1:3031';
const image=await sharp({create:{width:1200,height:800,channels:3,background:'#bbb8aa'}}).webp().toBuffer();
const recent=page=>page.locator('section[aria-labelledby="selected-heading"] .archive-photo > a').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('href')));
const ready=page=>page.locator('.homepage-map .world-map-canvas[data-map-ready="true"]').waitFor({timeout:30000});
async function pictures(context){await context.route(/\/photos\/[^/]+\/image\/(tiny|thumbnail|medium|large)/,route=>route.fulfill({status:200,contentType:'image/webp',body:image}));}
let expected;
try{
 for(const width of [1440,768,390,320]){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<=600,hasTouch:width<=600,reducedMotion:'reduce'});await pictures(context);
  let release;const gate=new Promise(resolve=>{release=resolve;});let requests=0;
  await context.route('**/world/data',async route=>{requests++;await gate;await route.continue();});
  const page=await context.newPage();let completed=0;page.on('response',response=>{if(response.url()===base+'/world/data'&&response.status()===200)completed++;});assert.equal((await page.goto(base+'/')).status(),200);
  await page.locator('#selected-heading').waitFor();await page.locator('.world-map-loading').waitFor();
  assert.equal(await page.locator('.archive-opening').count(),0);
  assert.equal(await page.locator('[aria-label="World view"]').count(),0);
  assert.equal(await page.getByRole('heading',{name:'World',exact:true}).count(),0);
  assert.equal(await page.locator('.archive-byline').textContent(),'Photography and places by Alex Lim');
  const ids=await recent(page);assert.ok(ids.length);if(expected)assert.deepEqual(ids,expected);else expected=ids;
  const before=await page.locator('#selected-heading').evaluate(node=>node.getBoundingClientRect().top);
  if(width===1440)assert.ok(before<900,'Recent heading should be in initial desktop viewport');
  release();await ready(page);assert.equal(completed,1,'Only one successful initial map data request (development StrictMode may cancel a probe)');assert.ok(requests<=2);if(process.argv.includes('--production'))assert.equal(requests,1,'Optimized production must make only one initial map-data request');
  const after=await page.locator('#selected-heading').evaluate(node=>node.getBoundingClientRect().top);
  assert.ok(Math.abs(after-before)<2,`Reserved map dimensions must prevent shift: ${width}: ${before} → ${after}`);
  const height=await page.locator('.world-map-canvas').evaluate(node=>node.clientHeight);assert.ok(Math.abs(height-(width>1000?470:width>600?400:320))<=2);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.equal(await page.locator('.world-map-stats').count(),0);
  if(width===1440){const canvas=page.locator('.world-map-canvas'),zoom=await canvas.getAttribute('data-zoom'),rect=await canvas.boundingBox();await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await page.mouse.wheel(0,180);await page.waitForTimeout(200);assert.ok(await page.evaluate(()=>scrollY>0));assert.equal(await canvas.getAttribute('data-zoom'),zoom);await page.evaluate(()=>scrollTo(0,0));}
  assert.doesNotMatch(await page.locator('.homepage-map').innerText(),/published destinations have coordinates/);
  await page.getByText('Browse destinations without the map',{exact:true}).click();
  assert.equal(await page.getByRole('link',{name:'Found Along Singapore',exact:true}).getAttribute('href'),'/singapore');
  await page.getByRole('button',{name:'Show Singapore on map',exact:true}).click();assert.equal(await page.locator('.world-map-popup a').getAttribute('href'),'/singapore');
  await page.getByRole('button',{name:'Reset to world view',exact:true}).click();
  await page.getByText('Browse destinations without the map',{exact:true}).click();
  await page.screenshot({path:`/tmp/home-map-${width}.png`,fullPage:true});
  assert.deepEqual(await recent(page),expected);
  if(width===1440){await page.locator('section[aria-labelledby="selected-heading"] .archive-photo > a').first().click();await page.waitForURL(base+expected[0]);assert.ok(await page.locator('.archive-detail-image').count());}
  await context.close();console.log(`${width}px homepage map, reserved space, Recent, Singapore and navigation passed`);
 }
 for(const failure of ['data','asset','webgl']){
  const context=await browser.newContext({viewport:{width:390,height:900}});await pictures(context);
  if(failure==='data')await context.route('**/world/data',route=>route.fulfill({status:503,body:'Unavailable'}));
  if(failure==='asset')await context.route('**/maps/countries-ne50m-v5.1.2.geojson',route=>route.fulfill({status:503,body:'Unavailable'}));
  if(failure==='webgl')await context.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind==='webgl'||kind==='webgl2'?null:original.call(this,kind,...args);};});
  const page=await context.newPage();await page.goto(base+'/');await page.getByRole('link',{name:'Explore cities in Grid view',exact:true}).waitFor();
  assert.deepEqual(await recent(page),expected);assert.ok(await page.locator('.homepage-map').evaluate(node=>node.clientHeight<200),'Failure fallback should be discreet');
  await page.getByRole('link',{name:'Explore cities in Grid view',exact:true}).click();await page.locator('.world-grid').waitFor();await context.close();
 }
 console.log('Homepage map browser smoke passed, including independent Recent rendering, one initial data request and data/asset/WebGL failure isolation.');
}finally{await browser.close();}
