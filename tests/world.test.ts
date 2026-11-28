import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {createClient} from '@supabase/supabase-js';
import type {Database} from '../src/types/database';
import {randomUUID} from 'node:crypto';
import {createTestDatabase} from './database';
import {createAnonymousClient} from './public-client';
import {queryWorldIndex,WORLD_COVER_LIMIT} from '../src/lib/data/public-world';
import {queryCityGallery,cityUrl} from '../src/lib/data/public-cities';
import {queryHomepagePhotos} from '../src/lib/data/public-photos';
import {nextCoverIndex,coverRotationDelay} from '../src/lib/photos/cover-rotation';
import {deliverPublicImage} from '../src/lib/photos/public-image';
import {queryPhoto} from '../src/lib/data/public-photos';
const city='20000000-0000-4000-8000-000000000001';
async function fixture(){const db=await createTestDatabase();await db.exec(await readFile('supabase/tests/fixtures.sql','utf8'));return db;}
test('World uses one bounded read, prefers Nice/Featured, caps rotations and excludes hidden/Hotel photos',async()=>{
 const db=await fixture();try{
 const requests:string[]=[];const client=createAnonymousClient(db,requests);
 let result=await queryWorldIndex(client,1);assert.equal(requests.length,1);assert.equal(result.cities.length,1);
 assert.equal(result.cities[0].covers.length,1);assert.equal(result.cities[0].covers[0].id,'70000000-0000-4000-8000-000000000001');
 assert.doesNotMatch(JSON.stringify(result),/latitude|longitude|storage_key|file_hash|camera_model/);
 await db.query("update public.photos set featured=true where id='70000000-0000-4000-8000-000000000001'");
 result=await queryWorldIndex(client,1);assert.equal(result.cities[0].covers.length,1);
 for(let i=0;i<8;i++){const id=randomUUID();await db.query("insert into public.photos(id,filename,storage_key,file_hash,width,height,file_size,classification,context,status,processing_status,city_id,featured)values($1::uuid,'fixture.jpg',$1::text,repeat('a',64),1200,800,100,'nice','travel','published','ready',$2,true)",[id,city]);}
 result=await queryWorldIndex(client,1);assert.equal(result.cities[0].covers.length,WORLD_COVER_LIMIT);assert.ok(result.cities[0].covers.every(p=>p.featured));
 const cover=result.cities[0].covers[0];await db.query("update public.photos set status='draft',featured=false where id=$1",[cover.id]);
 assert.ok(!(await queryWorldIndex(client,1)).cities[0].covers.some(p=>p.id===cover.id));
 assert.equal((await deliverPublicImage(cover.id,'medium',{visible:async id=>!!await queryPhoto(client,id),media:async()=>{throw new Error('Must not read hidden bytes');},missing:()=>false})).status,404);
 await db.exec("update public.photos set status='draft',featured=false where classification='nice'");
 result=await queryWorldIndex(client,1);assert.equal(result.cities[0].covers.length,1);assert.equal(result.cities[0].covers[0].id,'70000000-0000-4000-8000-000000000002');
 await db.exec("update public.photos set status='draft',featured=false");assert.deepEqual(await queryWorldIndex(client,1),{cities:[],hasNext:false});
 }finally{await db.close();}
});
test('Singapore is filtered before World pagination; gallery and homepage keep their existing content',async()=>{
 const db=await fixture();try{
 await db.exec("update public.countries set code='SG' where code='VC'");
 const client=createAnonymousClient(db);assert.equal((await queryWorldIndex(client,1)).cities.length,0);
 assert.ok((await queryHomepagePhotos(client)).length>0); // Homepage is not World-filtered.
 const gallery=await queryCityGallery(client,'SG','city',1);assert.ok(gallery);assert.equal(cityUrl(gallery.city),'/world/sg/city');assert.ok(!gallery.photos.some(p=>p.id===gallery.hero.id));
 const country=randomUUID();await db.query("insert into public.countries(id,name,code,slug) values($1,'World Country','WC','world-country')",[country]);
 for(let i=0;i<26;i++){const c=randomUUID();await db.query("insert into public.cities(id,country_id,name,slug)values($1,$2,$3,$4)",[c,country,'City '+String(i).padStart(2,'0'),'city-'+i]);
 const id=randomUUID();await db.query("insert into public.photos(id,filename,storage_key,file_hash,width,height,file_size,classification,context,status,processing_status,city_id)values($1::uuid,'x.jpg',$1::text,repeat('b',64),800,400,100,'record','travel','published','ready',$2)",[id,c]);}
 const first=await queryWorldIndex(client,1),second=await queryWorldIndex(client,2);assert.equal(first.cities.length,24);assert.equal(first.hasNext,true);assert.equal(second.cities.length,2);assert.equal(second.hasNext,false);
 assert.deepEqual([...first.cities,...second.cities].map(c=>c.name),Array.from({length:26},(_,i)=>'City '+String(i).padStart(2,'0')));
 }finally{await db.close();}
});
test('cover rotation has bounded stagger and stops when no other eligible image remains',()=>{
 assert.equal(nextCoverIndex(0,1,new Set()),null);assert.equal(nextCoverIndex(0,3,new Set()),1);assert.equal(nextCoverIndex(0,3,new Set([1])),2);assert.equal(nextCoverIndex(0,2,new Set([1])),null);
 const delays=Array.from({length:7},(_,i)=>coverRotationDelay(i));assert.equal(new Set(delays).size,7);assert.ok(delays.every(ms=>ms>=6000&&ms<=8000));
});

test('World operational failure rejects instead of claiming an empty directory',async()=>{
 const client=createClient<Database>('https://fixture.invalid','fixture-key',{global:{fetch:async()=>Response.json({message:'Unavailable'},{status:503})}});
 await assert.rejects(queryWorldIndex(client,1),/World collections unavailable/);
});
