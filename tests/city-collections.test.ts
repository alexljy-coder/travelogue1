import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../src/types/database';
import { createTestDatabase } from './database';
import { createAnonymousClient } from './public-client';
import { cityUrl, queryCityGallery, queryCityIndex, queryDirectoryFeatures } from '../src/lib/data/public-cities';
import { queryHomepagePhotos } from '../src/lib/data/public-photos';

test('public city collections distinguish country-scoped slugs and reflect withdrawal', async()=>{
  const db=await createTestDatabase();
  try {
    await db.exec(await readFile('supabase/tests/fixtures.sql','utf8'));
    const cities=(await db.query<{id:string;slug:string;code:string}>('select c.id,c.slug,k.code from public.cities c join public.countries k on k.id=c.country_id order by c.id')).rows;
    const [first,second]=cities;
    await db.query('update public.cities set slug=$1 where id=$2',[first.slug,second.id]);
    await db.query("update public.photos set city_id=$1,trip_id=null,location_id=null,featured=true where filename='draft-location.jpg'",[second.id]);
    await db.query("update public.cities set name=case when id=$1 then 'Zurich' else 'Athens' end",[first.id]);
    const requests:string[]=[];
    const client=createAnonymousClient(db,requests);
    const index=await queryCityIndex(client,1);
    assert.equal(index.cities.length,2);
    assert.equal(requests.length,2);
    assert.deepEqual(index.cities.map(city=>city.city_name),['Athens','Zurich']);
    assert.deepEqual((await queryDirectoryFeatures(client)).map(photo=>photo.city_id),[second.id]);
    await db.query("update public.photos set featured=true where classification='nice' and status='published'");
    await db.query("insert into public.photos(filename,storage_key,file_hash,width,height,file_size,classification,context,status,processing_status,city_id,featured) values('extra.jpg','extra/',repeat('f',64),800,600,100,'nice','travel','published','ready',$1,true)",[first.id]);
    const features=await queryDirectoryFeatures(client);
    assert.equal(features.length,2);
    assert.ok(features.every(photo=>photo.context==='travel' && photo.featured));
    await db.query("delete from public.photos where filename='extra.jpg'");
    assert.equal(new Set(index.cities.map(cityUrl)).size,2);
    const gallery=await queryCityGallery(client,second.code,first.slug,1);
    assert.equal(gallery?.hero.city_id,second.id);
    assert.equal(gallery?.hero.trip_id,null);
    assert.equal(gallery?.hero.location_id,null);
    assert.deepEqual(gallery?.photos,[]);
    await db.query("update public.photos set featured=false where city_id is distinct from $1",[second.id]);
    const home=await queryHomepagePhotos(client);
    assert.equal(home[0].id,gallery?.hero.id);
    assert.ok(home.every(p=>p.context==='travel'&&p.classification==='nice'));
    await db.query("update public.photos set status='draft',featured=false where city_id=$1",[second.id]);
    assert.equal(await queryCityGallery(client,second.code,first.slug,1),null);
    assert.equal((await queryCityIndex(client,1)).cities.length,1);
    await db.exec("update public.photos set status='draft',featured=false");
    assert.deepEqual(await queryCityIndex(client,1),{cities:[],hasNext:false});
    assert.deepEqual(await queryHomepagePhotos(client),[]);
    assert.deepEqual(await queryDirectoryFeatures(client),[]);
  } finally {await db.close();}
});

test('public query errors are distinct from empty city and homepage results',async()=>{
  const client=createClient<Database>('https://fixture.invalid','fixture-key',{global:{fetch:async()=>Response.json({message:'fixture unavailable'},{status:503})}});
  await assert.rejects(queryCityIndex(client,1),/unavailable/);
  await assert.rejects(queryHomepagePhotos(client),/unavailable/);
});
