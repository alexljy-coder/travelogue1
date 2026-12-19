// Optional real desktop Safari check. Never enables Remote Automation/settings.
// Run against LOCAL_FIXTURE_MAP=1 preview on port 3031.
import {spawn} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const driver=spawn('/usr/bin/safaridriver',['-p','4447'],{stdio:'ignore'}),base='http://127.0.0.1:4447';let session;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function request(path,body){const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000)});return (await r.json()).value;}
try{
 for(let n=0;n<30;n++){try{await request('/status');break;}catch{await delay(100);}}
 const result=await request('/session',{capabilities:{alwaysMatch:{browserName:'safari'}}});
 if(result.error){console.log('SAFARI UNVERIFIED: '+result.message);}
 else{
  session=result.sessionId;
  const command=(path,body)=>request(`/session/${session}${path}`,body);
  const js=script=>command('/execute/sync',{script,args:[]});
  const wait=async script=>{for(let n=0;n<100;n++){if(await js(script))return;await delay(300);}throw new Error('Safari page condition timed out.');};
  await command('/window/rect',{width:1440,height:1000});
  await command('/url',{url:'http://127.0.0.1:3031/'});
  await wait('return document.querySelector(".world-map-canvas")?.dataset.mapReady === "true";');
  assert.equal(await js('return document.querySelectorAll(".world-grid").length;'),0);
  assert.equal(await js('return !!document.querySelector("#selected-heading") && !document.querySelector(".archive-opening");'),true);
  assert.equal(await js('return document.documentElement.scrollWidth <= innerWidth;'),true);
  await writeFile('/tmp/foundalong-safari-map.png',Buffer.from(await command('/screenshot'),'base64'));
  await command('/url',{url:'http://127.0.0.1:3031/world'});
  await wait('return !!document.querySelector(".world-grid");');
  assert.equal(await js('return document.querySelectorAll(".world-map-canvas").length;'),0);
  console.log('Desktop Safari homepage map, Recent photography, default World Grid and no-overflow smoke PASSED. Mobile Safari remains unverified.');
 }
}finally{if(session)await fetch(`${base}/session/${session}`,{method:'DELETE'}).catch(()=>{});driver.kill('SIGTERM');}
