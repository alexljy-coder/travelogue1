import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {asRole,createTestDatabase} from './database';

test('City migration backfills without widening legacy visibility or changing stored media identities',async()=>{
 const db=await createTestDatabase('20261004000100_remove_stays.sql');
 try {
  await db.exec(await readFile('tests/fixtures/city-legacy.sql','utf8'));
  const visible=()=>asRole(db,'anon',null,async()=>(await db.query('select id from public.photos order by id')).rows);
  const before=await visible();
  const media=()=>db.query('select id,storage_key,file_hash,latitude,longitude from public.photos order by id');
  const oldMedia=await media();
  await db.exec(await readFile('supabase/migrations/20261114000100_city_photo_workflow.sql','utf8'));
  assert.deepEqual(await visible(),before);
  assert.deepEqual((await media()).rows,oldMedia.rows);
  assert.equal((await db.query("select id from public.photos where context='travel' and location_id is not null and city_id is null")).rows.length,0);
  assert.equal((await db.query("select id from public.photos where context='travel' and city_id is null")).rows.length,1);
 }finally{await db.close();}
});
