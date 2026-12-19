// Disposable LOCAL_FIXTURE_MAP=1 + LOCAL_FIXTURE_WORLD=1 only. No hosted writes.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH),sharp=require('sharp');
const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--enable-webgl']});
const base='http://127.0.0.1:3031',fixture='http://127.0.0.1:54329';
const image=await sharp({create:{width:1200,height:800,channels:3,background:'#bbb8aa'}}).webp().toBuffer();
async function pictures(context,requests){await context.route(/\/photos\/[^/]+\/image\/(tiny|thumbnail|medium|large)/,route=>{requests.push(route.request().url());return route.fulfill({status:200,contentType:'image/webp',body:image});});}
async function ready(page){await page.locator('.world-map-canvas[data-map-ready="true"]').waitFor({timeout:30000});}
async function camera(page){return page.locator('.world-map-canvas').evaluate(node=>({zoom:Number(node.dataset.zoom),center:JSON.parse(node.dataset.center),rect:{x:node.getBoundingClientRect().x,y:node.getBoundingClientRect().y,width:node.clientWidth,height:node.clientHeight}}));}
async function point(page,lng,lat){const state=await camera(page),size=512*2**state.zoom;const y=value=>(1-Math.log(Math.tan(value*Math.PI/180)+1/Math.cos(value*Math.PI/180))/Math.PI)/2*size;return {x:state.rect.x+1+state.rect.width/2+(lng-state.center[0])/360*size,y:state.rect.y+1+state.rect.height/2+y(lat)-y(state.center[1])};}
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),images=[],requests=[];
 context.on('request',request=>requests.push(request.url()));await pictures(context,images);
 const page=await context.newPage();page.on('pageerror',error=>console.error('PAGE ERROR',error.message));
 await context.request.patch(fixture+'/rest/v1/photos?select=id&id=eq.91000000-0000-4000-8000-000000000004',{headers:{Authorization:'Bearer fixture-edit-token',Accept:'application/vnd.pgrst.object+json'},data:{status:'published'}});
 const response=await page.goto(base+'/world?view=map');assert.equal(response.status(),200);await ready(page);
 assert.equal(images.length,0,'Map must not load cover photographs');assert.equal(await page.locator('.world-grid').count(),0);
 assert.equal(await page.getByRole('link',{name:'Map',exact:true}).getAttribute('aria-current'),'page');
 const api=await context.request.get(base+'/world/data');assert.match(api.headers()['cache-control'],/no-store/);const data=await api.json();
 assert.equal(await page.locator('.world-map-stats').count(),0);
 assert.equal(data.markers.filter(marker=>marker.countryCode==='SG').length,1);
 assert.doesNotMatch(await page.locator('.world-map-section').innerText(),/published destinations have coordinates|Mapped destinations/);
 assert.doesNotMatch(JSON.stringify(data),/geonames_id|coordinate_source|storage_key|file_hash|caption|1\.23456789|103\.98765432/);
 assert.ok(!requests.some(url=>url.includes('data/geography')||url.includes('demotiles')||url.includes('mapbox')||url.includes('tile.openstreetmap')));
 assert.ok(requests.filter(url=>url.startsWith('http')).every(url=>url.startsWith(base)),'All map requests must be self-hosted');
 // Interior China is highlighted, unvisited France is grey.
 const screen=await page.screenshot();const decoded=await sharp(screen).raw().toBuffer({resolveWithObject:true});
 for(const [lng,lat,color]of [[90,35,[167,182,157]],[3,44,[227,226,220]]]){const p=await point(page,lng,lat),offset=(Math.round(p.y)*decoded.info.width+Math.round(p.x))*decoded.info.channels;const actual=[...decoded.data.subarray(offset,offset+3)];assert.ok(actual.every((c,i)=>Math.abs(c-color[i])<12),`Country color ${lng},${lat}: ${actual}`);}
 const beforeWheel=await camera(page);await page.mouse.move(beforeWheel.rect.x+beforeWheel.rect.width/2,beforeWheel.rect.y+beforeWheel.rect.height/2);await page.mouse.wheel(0,180);await page.waitForTimeout(200);assert.ok(await page.evaluate(()=>scrollY>0),'Map must not intercept page scrolling');assert.equal((await camera(page)).zoom,beforeWheel.zoom);await page.evaluate(()=>scrollTo(0,0));
 const china=await point(page,90,35);await page.mouse.click(china.x,china.y);await page.waitForFunction(()=>Number(document.querySelector('.world-map-canvas').dataset.zoom)>5);
 assert.ok(Math.abs((await camera(page)).center[0]-116.4)<0.1,'Country click focuses its published City, not sovereign territory bounds');
 await page.getByRole('button',{name:'Reset to world view',exact:true}).click();await page.waitForTimeout(200);
 const london=await point(page,-0.12,51.5);await page.mouse.click(london.x,london.y);await page.waitForFunction(()=>Number(document.querySelector('.world-map-canvas').dataset.zoom)>=7.9);
 await page.waitForTimeout(700);const overlap=await point(page,-0.12,51.5);await page.mouse.click(overlap.x,overlap.y);await page.locator('.world-map-popup').waitFor();
 assert.equal(await page.locator('.world-map-popup a').count(),2,'Overlapping City markers must both remain selectable');
 assert.deepEqual((await page.locator('.world-map-popup a').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('href')))).sort(),['/world/gb/london','/world/gb/london-nearby']);
 await page.getByText('Browse destinations without the map',{exact:true}).click();
 assert.equal(await page.getByRole('link',{name:'Found Along Singapore',exact:true}).getAttribute('href'),'/singapore');
 await page.getByRole('button',{name:'Show Singapore on map',exact:true}).click();assert.equal(await page.locator('.world-map-popup a').getAttribute('href'),'/singapore');
 await page.getByRole('link',{name:'Grid',exact:true}).click();await page.waitForURL('**view=grid');await page.locator('.world-grid').waitFor();
 assert.equal(await page.locator('.world-map-canvas').count(),0);assert.equal(await page.locator('.world-grid h2').filter({hasText:'Singapore'}).count(),0);
 assert.ok(await page.locator('.world-cover').evaluateAll(nodes=>nodes.every(node=>Math.abs(node.clientWidth/node.clientHeight-4/3)<0.01)));
 await page.goBack();await ready(page);await page.goForward();await page.locator('.world-grid').waitFor();
 // Fresh Grid must not request map assets; homepage now deliberately uses the map.
 const gridContext=await browser.newContext(),gridRequests=[],loadedScripts=[];gridContext.on('response',r=>{if(r.request().resourceType()==='script')loadedScripts.push(r.text().catch(()=>''));});gridContext.on('request',r=>gridRequests.push(r.url()));await pictures(gridContext,[]);const gridPage=await gridContext.newPage();
 await gridPage.goto(base+'/world');assert.equal(await gridPage.getByRole('link',{name:'Grid',exact:true}).getAttribute('aria-current'),'page');assert.deepEqual(await gridPage.locator('[aria-label="World view"] a').allTextContents(),['Grid','Map']);await gridPage.waitForTimeout(800);assert.ok(!gridRequests.some(url=>url.includes('/maps/')||url.includes('/world/data')));assert.equal(await gridPage.locator('.world-map-canvas').count(),0);
 assert.ok(!(await Promise.all(loadedScripts)).some(code=>code.includes('MAX_PARALLEL_IMAGE_REQUESTS')&&code.includes('getClusterExpansionZoom')),'Grid must not load the MapLibre engine');await gridPage.goto(base+'/');await ready(gridPage);assert.equal(await gridPage.locator('.archive-opening').count(),0);await gridPage.locator('#selected-heading').waitFor();await gridPage.goto(base+'/world');await gridPage.getByRole('link',{name:'Map',exact:true}).click();await gridPage.waitForURL('**view=map');await ready(gridPage);await gridPage.goBack();await gridPage.locator('.world-grid').waitFor();await gridPage.goForward();await ready(gridPage);await gridContext.close();
 for(const width of [1440,768,390,320]){await page.setViewportSize({width,height:900});await page.goto(base+'/world');await page.locator('.world-grid').waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.ok(await page.locator('.world-cover').evaluateAll(nodes=>nodes.every(node=>Math.abs(node.clientWidth/node.clientHeight-4/3)<0.01)));await page.goto(base+'/world?view=map');await ready(page);const viewport=await camera(page);for(const [lng,lat]of [[103.82,1.35],[-74,40.7]]){const location=await point(page,lng,lat);assert.ok(location.x>=viewport.rect.x&&location.x<=viewport.rect.x+viewport.rect.width,'World view must fit destinations across continents');}assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:`/tmp/world-map-${width}.png`,fullPage:true});}
 // Genuine current-state withdrawal through fixture's authenticated RLS adapter.
 const patch=await context.request.patch(fixture+'/rest/v1/photos?select=id&id=eq.91000000-0000-4000-8000-000000000004',{headers:{Authorization:'Bearer fixture-edit-token',Accept:'application/vnd.pgrst.object+json'},data:{status:'draft',featured:false}});assert.equal(patch.status(),200);
 const withdrawn=await (await context.request.get(base+'/world/data')).json();assert.ok(!withdrawn.destinations.some(row=>row.name==='New York'));assert.ok(!withdrawn.countries.some(row=>row.code==='US'));
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.waitForFunction(()=>!document.querySelector('.world-map-destinations')?.textContent.includes('New York'));
 // Source JPEG still rejected through ordinary public delivery.
 assert.equal((await context.request.get(base+'/photos/91000000-0000-4000-8000-000000000004/image/source')).status(),404);
 for(const failure of ['asset','webgl']){
  const failed=await browser.newContext();if(failure==='asset')await failed.route('**/maps/countries-ne50m-v5.1.2.geojson',route=>route.fulfill({status:503,body:'Unavailable'}));
  else await failed.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind==='webgl'||kind==='webgl2'?null:original.call(this,kind,...args);};});
  await pictures(failed,[]);const failurePage=await failed.newPage();await failurePage.goto(base+'/world?view=map');await failurePage.getByRole('link',{name:'Explore cities in Grid view',exact:true}).waitFor();await failurePage.getByRole('link',{name:'Explore cities in Grid view',exact:true}).click();await failurePage.locator('.world-grid').waitFor();await failed.close();
 }
 // Countries still highlight when all eligible destinations lack coordinates.
 const missing=data.destinations.find(row=>row.countryCode==='GB'&&row.latitude===null),gb=data.countries.find(row=>row.code==='GB');
 const unlocated=await browser.newContext();await unlocated.route('**/world/data',route=>route.fulfill({json:{destinations:[missing],markers:[],countries:[gb],statistics:{countries:1,destinations:1,mappedDestinations:0}}}));
 const unlocatedPage=await unlocated.newPage();await unlocatedPage.goto(base+'/world?view=map');await ready(unlocatedPage);assert.doesNotMatch(await unlocatedPage.locator('.world-map-section').innerText(),/published destinations have coordinates/);assert.equal(await unlocatedPage.locator('.world-map-canvas').count(),1);await unlocated.close();
 // Empty refresh is genuine response data, not a claim that a failed request is empty.
 const empty=await browser.newContext();await empty.route('**/world/data',route=>route.fulfill({json:{destinations:[],markers:[],countries:[],statistics:{countries:0,destinations:0,mappedDestinations:0}}}));const emptyPage=await empty.newPage();await emptyPage.goto(base+'/world?view=map');await emptyPage.getByText('No published destinations yet.',{exact:true}).waitFor();assert.equal(await emptyPage.locator('.world-map-stats').count(),0);await empty.close();
 console.log('World Map browser smoke passed: Grid default/Map toggle/history, local-only requests, hidden statistics/current-state privacy, country colors/click, clusters/overlaps/popups, Singapore, Grid/home regression, all four widths, withdrawal and asset/WebGL/empty fallbacks.');
}finally{await browser.close();}
