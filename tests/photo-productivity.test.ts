import assert from 'node:assert/strict';
import {before,after,beforeEach,test} from 'node:test';
import {readFile} from 'node:fs/promises';
import type {PGlite} from '@electric-sql/pglite';
import {createTestDatabase,asRole} from './database';
import {createPhotoEditorClient} from './photo-editor-client';
import {createAnonymousClient} from './public-client';
import {runPhotoQueue} from '../src/lib/photos/queue';
import {managerRequest,updateManagedPhoto} from '../src/lib/photos/manager';
import {MAX_BATCH,scanFiles,batchSchema} from '../src/lib/photos/model';
import {queryPhoto} from '../src/lib/data/public-photos';
import {queryWorldIndex} from '../src/lib/data/public-world';
let db:PGlite;
const id='70000000-0000-4000-8000-000000000001',city='20000000-0000-4000-8000-000000000001',otherCity='20000000-0000-4000-8000-000000000002',hotel='70000000-0000-4000-8000-000000000003';
before(async()=>{db=await createTestDatabase();});after(async()=>db.close());
beforeEach(async()=>{
 await db.exec('truncate public.countries,public.cities,public.locations,public.trips,public.trip_cities,public.trip_locations,public.hotels,public.photos,public.import_items,public.import_batches,private.admin_identity,auth.users');
 await db.exec(await readFile('supabase/tests/fixtures.sql','utf8'));
});
test('30-photo queue is bounded to three, preserves successful tasks and retries only failed work',async()=>{
 let active=0,max=0;const completed=new Set<number>(),failed=new Set<number>();
 const work=async(n:number)=>{active++;max=Math.max(active,max);await new Promise(resolve=>setTimeout(resolve,2));active--;if(n===7)failed.add(n);else completed.add(n);};
 await runPhotoQueue(Array.from({length:30},(_,n)=>n),work);
 assert.equal(max,3);assert.equal(completed.size,29);assert.deepEqual([...failed],[7]);
 const retried:number[]=[];await runPhotoQueue([...failed],async n=>{retried.push(n);completed.add(n);});assert.deepEqual(retried,[7]);assert.equal(completed.size,30);
});
test('uncertain queue pauses new work and waits for all already-started tasks',async()=>{
 const started:number[]=[],settled:number[]=[];
 const done=await runPhotoQueue([0,1,2,3,4],async n=>{started.push(n);await new Promise(resolve=>setTimeout(resolve,n===0?1:10));settled.push(n);return n!==0;});
 assert.equal(done,false);assert.deepEqual(started,[0,1,2]);assert.equal(settled.length,3);
 await assert.rejects(runPhotoQueue([1],async()=>{},4));
 let settledAfterError=false;
 await assert.rejects(runPhotoQueue([0,1],async n=>{if(!n)throw new Error('Uncertain');await new Promise(resolve=>setTimeout(resolve,5));settledAfterError=true;}));assert.equal(settledAfterError,true);
});
test('client and database accept 30 eligible JPEGs and reject 31; Personal never consumes capacity',async()=>{
 assert.equal(MAX_BATCH,30);
 const files=Array.from({length:30},(_,n)=>({name:`${n}.jpg`,type:'image/jpeg',size:100,webkitRelativePath:`01 Nice/${n}.jpg`}));
 assert.equal(scanFiles(files,'nice').errors.length,0);assert.ok(scanFiles([...files,files[0]],'nice').errors.length);
 assert.equal(scanFiles([...files,{...files[0],webkitRelativePath:'03 Personal/private.jpg'}],'nice').skipped.length,1);
 assert.equal(batchSchema.safeParse({id:crypto.randomUUID(),source_name:'Test',total:30,eligible:30,skipped:0}).success,true);
 await asRole(db,'authenticated','00000000-0000-4000-8000-000000000001',async()=>{
  await db.query("select public.admin_create_import_batch($1,'Thirty',30,30,0)",[crypto.randomUUID()]);
  await assert.rejects(db.query("select public.admin_create_import_batch($1,'Too many',31,31,0)",[crypto.randomUUID()]),/Invalid import counts/);
 });
});
test('manager publishes City-only normal photo, updates classification/caption/City and withdraws immediately',async()=>{
 const client=createPhotoEditorClient(db),anonymous=createAnonymousClient(db);
 await db.query("update public.photos set status='draft',featured=false,trip_id=null,location_id=null where id=$1",[id]);
 assert.equal((await updateManagedPhoto(client,id,{status:'published'})).photo?.status,'published');
 assert.ok(await queryPhoto(anonymous,id));
 const changed=await updateManagedPhoto(client,id,{city_id:otherCity,classification:'record',caption:'New caption'});
 assert.equal(changed.photo?.city_id,otherCity);assert.equal(changed.photo?.classification,'record');assert.equal(changed.photo?.caption,'New caption');
 assert.equal((await updateManagedPhoto(client,id,{classification:'nice',featured:true})).photo?.featured,true);
 assert.equal((await updateManagedPhoto(client,id,{status:'draft'})).photo?.featured,false);
 assert.equal(await queryPhoto(anonymous,id),null);
});
test('mixed eligible/ineligible publication returns per-photo actual persisted state and actionable errors',async()=>{
 const client=createPhotoEditorClient(db);
 await db.query("update public.photos set status='draft',featured=false,city_id=null,trip_id=null,location_id=null where id=$1",[id]);
 const rejected=await updateManagedPhoto(client,id,{status:'published'});assert.match(rejected.error??'',/Choose a City/);assert.equal(rejected.photo?.status,'draft');
 assert.equal((await updateManagedPhoto(client,id,{city_id:city})).photo?.city_id,city);
 assert.equal((await updateManagedPhoto(client,id,{status:'published'})).error,undefined);
 await updateManagedPhoto(client,id,{classification:'record'});
 const feature=await updateManagedPhoto(client,id,{featured:true});assert.match(feature.error??'',/Featured/);assert.equal(feature.photo?.featured,false);
 const lost=await updateManagedPhoto(createPhotoEditorClient(db,{updateResponse:'lost'}),id,{caption:'Committed despite lost response'});
 assert.ok(lost.error);assert.equal(lost.photo?.caption,'Committed despite lost response');
});
test('Hotel ownership is preserved, unrelated sessions are rejected and Feature changes reach World',async()=>{
 const client=createPhotoEditorClient(db);
 const result=await updateManagedPhoto(client,hotel,{city_id:city});assert.match(result.error??'',/Hotel geography/);assert.equal(result.photo?.city_id,null);
 assert.equal((await updateManagedPhoto(client,hotel,{caption:'Hotel caption'})).photo?.caption,'Hotel caption');
 const denied=await updateManagedPhoto(createPhotoEditorClient(db,{userId:'00000000-0000-4000-8000-000000000002'}),id,{status:'draft'});assert.ok(denied.error);assert.equal(denied.photo,null);
 await db.query('update public.photos set trip_id=null,location_id=null where id=$1',[id]);
 await updateManagedPhoto(client,id,{status:'published',classification:'nice',featured:true});
 const cover=crypto.randomUUID();
 await db.query("insert into public.photos(id,filename,storage_key,file_hash,width,height,file_size,classification,context,status,processing_status,city_id,featured) values($1::uuid,'other-cover.jpg',$1::text,repeat('e',64),800,600,100,'nice','travel','published','ready',$2,true)",[cover,city]);
 const world=await queryWorldIndex(createAnonymousClient(db),1);const collection=world.cities.find(c=>c.id===city);assert.ok(collection?.covers.some(p=>p.id===id));assert.ok(collection?.covers.some(p=>p.id===cover));
 await updateManagedPhoto(client,id,{featured:false});
 const changed=await queryWorldIndex(createAnonymousClient(db),1);assert.deepEqual(changed.cities.find(c=>c.id===city)?.covers.map(p=>p.id),[cover]);
 await updateManagedPhoto(client,id,{status:'draft'});assert.ok(!JSON.stringify(await queryWorldIndex(createAnonymousClient(db),1)).includes(id));
 assert.equal(managerRequest.safeParse({ids:[id,id],patch:{status:'draft'}}).success,false);
 assert.equal(managerRequest.safeParse({ids:[id],patch:{context:'hotel'}}).success,false);
});
