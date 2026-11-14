import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../src/types/database';
import { createTestDatabase } from './database';
import { createAnonymousClient } from './public-client';
import { cityUrl, queryCityGallery, queryCityIndex } from '../src/lib/data/public-cities';
import { queryHomepagePhotos } from '../src/lib/data/public-photos';

test('public city collections distinguish country-scoped slugs and reflect withdrawal', async()=>{
  const db=await createTestDatabase();
  try {
    await db.exec(await readFile('supabase/tests/fixtures.sql','utf8'));
    const cities=(await db.query<{id:string;slug:string;code:string}>('select c.id,c.slug,k.code from public.cities c join public.countries k on k.id=c.country_id order by c.id')).rows;
    const [first,second]=cities;
    await db.query('update public.cities set slug=$1 where id=$2',[first.slug,second.id]);
    await db.query("update public.photos set city_id=$1,trip_id=null,location_id=null,featured=true where filename='draft-location.jpg'",[second.id]);
    const requests:string[]=[];
    const client=createAnonymousClient(db,requests);
    const index=await queryCityIndex(client,1);
    assert.equal(index.cities.length,2);
    assert.equal(requests.length,2);
    assert.equal(new Set(index.cities.map(cityUrl)).size,2);
    const gallery=await queryCityGallery(client,second.code,first.slug,1);
    assert.equal(gallery?.hero.city_id,second.id);
    assert.equal(gallery?.hero.trip_id,null);
    assert.equal(gallery?.hero.location_id,null);
    assert.deepEqual(gallery?.photos,[]);
    const home=await queryHomepagePhotos(client);
    assert.equal(home[0].id,gallery?.hero.id);
    assert.ok(home.every(p=>p.context==='travel'&&p.classification==='nice'));
    await db.query("update public.photos set status='draft',featured=false where city_id=$1",[second.id]);
    assert.equal(await queryCityGallery(client,second.code,first.slug,1),null);
    assert.equal((await queryCityIndex(client,1)).cities.length,1);
    await db.exec("update public.photos set status='draft',featured=false");
    assert.deepEqual(await queryCityIndex(client,1),{cities:[],hasNext:false});
    assert.deepEqual(await queryHomepagePhotos(client),[]);
  } finally {await db.close();}
});

test('public query errors are distinct from empty city and homepage results',async()=>{
  const client=createClient<Database>('https://fixture.invalid','fixture-key',{global:{fetch:async()=>Response.json({message:'fixture unavailable'},{status:503})}});
  await assert.rejects(queryCityIndex(client,1),/unavailable/);
  await assert.rejects(queryHomepagePhotos(client),/unavailable/);
});
