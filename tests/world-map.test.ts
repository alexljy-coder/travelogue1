import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {createClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';
import {asRole,createTestDatabase} from './database';
import {createAnonymousClient} from './public-client';
import {queryWorldMap,MAP_BATCH_SIZE,mapProjection} from '../src/lib/data/public-map';
import {summarizeMap,destinationBounds,countryBounds,polygonCode,validCoordinates,type MapDestination,type CountryBoundaries} from '../src/lib/maps/model';
import type {Database} from '../src/types/database';
const city='20000000-0000-4000-8000-000000000001',photo='70000000-0000-4000-8000-000000000001';
const destination=(overrides:Partial<MapDestination>={}):MapDestination=>({id:'one',name:'London',countryId:'gb',countryCode:'GB',countryName:'United Kingdom',latitude:51.5,longitude:-0.12,url:'/world/gb/london',...overrides});
async function fixture(){const db=await createTestDatabase();await db.exec(await readFile('supabase/tests/fixtures.sql','utf8'));return db;}
test('anon reproduces the empty-embed 42501 with real column-only ACLs; explicit ID witness and existing Grid succeed without grants',async()=>{
 const db=await fixture();try{
 await asRole(db,'anon',null,async()=>{
  const acl=(await db.query<{role:string;table_select:boolean;id_select:boolean;gps_select:boolean}>(`select current_user as role,
    has_table_privilege(current_user,'public.photos','SELECT') table_select,
    has_column_privilege(current_user,'public.photos','id','SELECT') id_select,
    has_column_privilege(current_user,'public.photos','latitude','SELECT') gps_select`)).rows[0];
  assert.deepEqual(acl,{role:'anon',table_select:false,id_select:true,gps_select:false});
  await assert.rejects(db.query(`select c.id from public.cities c inner join lateral (
    select jsonb_agg(witness) photos from (select p.* from public.photos p where p.city_id=c.id and p.context='travel' and p.status='published' limit 1)witness
   )eligible on eligible.photos is not null`),(error:unknown)=>!!error&&typeof error==='object'&&'code' in error&&error.code==='42501');
  for(const field of ['latitude','longitude','storage_key','file_hash','filename'])await assert.rejects(db.query(`select ${field} from public.photos`));
  await assert.rejects(db.query('select coordinate_source,geonames_id from public.cities'));
 });
 const client=createAnonymousClient(db);
 const legacy=await client.from('cities').select(mapProjection.replace('!inner(id)','!inner()')).eq('photos.context','travel').eq('photos.status','published').limit(1,{referencedTable:'photos'}).order('id').range(0,MAP_BATCH_SIZE-1);
 assert.equal(legacy.error?.code,'42501');assert.match(legacy.error.message,/permission denied for table photos/);
 const result=await queryWorldMap(client);assert.equal(result.destinations.length,1);assert.equal(result.destinations[0].id,city);
 assert.doesNotMatch(JSON.stringify(result),/70000000|filename|storage_key|file_hash|coordinate_source|geonames_id/);
 const {queryWorldIndex}=await import('../src/lib/data/public-world');
 const grid=await queryWorldIndex(client,1);assert.equal(grid.cities.length,1);assert.equal(grid.cities[0].id,city);
 await asRole(db,'anon',null,async()=>{assert.equal((await db.query<{allowed:boolean}>("select has_table_privilege(current_user,'public.photos','SELECT') allowed")).rows[0].allowed,false);await assert.rejects(db.query('select * from public.photos'));});
 }finally{await db.close();}
});
test('map uses bounded City-only payload and existing anonymous Photo eligibility; no provenance/GPS/photo metadata',async()=>{
 const db=await fixture();try{
 await db.query("update public.cities set latitude=51.5,longitude=-0.12,coordinate_source='manual' where id=$1",[city]);
 const requests:string[]=[],result=await queryWorldMap(createAnonymousClient(db,requests));
 assert.deepEqual(requests,['map:cities']);assert.equal(result.statistics.countries,1);assert.equal(result.statistics.destinations,1);assert.equal(result.markers[0].latitude,51.5);
 assert.doesNotMatch(JSON.stringify(result),/coordinate_source|geonames_id|caption|file_hash|storage_key|internal_notes|camera|70000000/);
 assert.equal(result.destinations[0].url,'/world/vc/city');
 await db.exec("update public.photos set status='draft',featured=false where context='travel'");
 assert.deepEqual((await queryWorldMap(createAnonymousClient(db))).statistics,{countries:0,destinations:0,mappedDestinations:0});
 }finally{await db.close();}
});
test('publication/withdrawal, hidden required parents and current City coordinates affect map on the next read',async()=>{
 const db=await fixture();try{
 const client=createAnonymousClient(db);
 await db.exec("update public.photos set status='draft',featured=false where context='travel'");assert.equal((await queryWorldMap(client)).destinations.length,0);
 await db.query("update public.photos set status='published' where id=$1",[photo]);assert.equal((await queryWorldMap(client)).destinations.length,1);assert.equal((await queryWorldMap(client)).markers.length,0);
 await db.query('update public.cities set latitude=1,longitude=103 where id=$1',[city]);assert.equal((await queryWorldMap(client)).markers[0].longitude,103);
 await db.query("update public.trips set status='draft' where id='30000000-0000-4000-8000-000000000001'");assert.equal((await queryWorldMap(client)).destinations.length,0);
 await db.query('update public.photos set trip_id=null,location_id=null where id=$1',[photo]);assert.equal((await queryWorldMap(client)).destinations.length,1);
 await db.query("update public.photos set status='draft' where id=$1",[photo]);assert.equal((await queryWorldMap(client)).countries.length,0);
 }finally{await db.close();}
});
test('Singapore collapses markers without collapsing distinct archive statistics; territories stay separate',()=>{
 const result=summarizeMap([destination(),destination(),destination({id:'sg-2',name:'Neighbourhood',countryId:'sg',countryCode:'SG',countryName:'Singapore',latitude:1.4,longitude:103.9}),destination({id:'sg-1',name:'Singapore',countryId:'sg',countryCode:'SG',countryName:'Singapore',latitude:1.35,longitude:103.82}),destination({id:'gu',name:'Guam',countryId:'gu',countryCode:'GU'}),destination({id:'us',name:'New York',countryId:'us',countryCode:'US'}),destination({id:'hk',name:'Hong Kong',countryId:'hk',countryCode:'HK'}),destination({id:'cn',name:'Beijing',countryId:'cn',countryCode:'CN'}),destination({id:'missing',latitude:null,longitude:null})]);
 assert.deepEqual(result.statistics,{countries:6,destinations:8,mappedDestinations:7});assert.equal(result.markers.length,6);
 const singapore=result.markers.filter(row=>row.countryCode==='SG');assert.equal(singapore.length,1);assert.equal(singapore[0].id,'sg-1');assert.equal(singapore[0].url,'/singapore');
 assert.equal(polygonCode('UK'),'GB');for(const code of ['GB','US','GU','CN','HK','SG'])assert.equal(polygonCode(code),code);
 assert.equal(validCoordinates(destination({latitude:91})),false);assert.equal(validCoordinates(destination({longitude:NaN})),false);
});
test('more than one PostgREST response page is fetched without Photo reads or fabricated totals',async()=>{
 const db=await fixture();try{
 await db.query(`insert into public.cities(id,country_id,name,slug) select gen_random_uuid(),'10000000-0000-4000-8000-000000000001','Map city '||n,'map-city-'||n from generate_series(1,$1) n`,[MAP_BATCH_SIZE]);
 const cities=(await db.query<{id:string}>("select id from public.cities where slug like 'map-city-%'")).rows;
 for(const {id}of cities){const p=randomUUID();await db.query("insert into public.photos(id,filename,storage_key,file_hash,width,height,file_size,classification,context,status,processing_status,city_id) values($1::uuid,'record.jpg',$1::text,repeat('a',64),800,600,100,'record','travel','published','ready',$2)",[p,id]);}
 const requests:string[]=[],result=await queryWorldMap(createAnonymousClient(db,requests));assert.equal(result.statistics.destinations,MAP_BATCH_SIZE+1);assert.deepEqual(requests,['map:cities','map:cities']);
 }finally{await db.close();}
});
test('country bounds focus the largest land component; destination bounds take the short dateline arc',async()=>{
 assert.deepEqual(destinationBounds([destination()].filter(validCoordinates)),[[-0.12000000000000455,51.5],[-0.12000000000000455,51.5]]);
 const bounds=destinationBounds([destination({longitude:175}),destination({longitude:-175})].filter(validCoordinates))!;assert.ok(bounds[1][0]-bounds[0][0]<11);
 assert.equal(destinationBounds([]),null);
 const polar=destinationBounds([destination({latitude:90})].filter(validCoordinates))!;assert.ok(polar[0][1]<=polar[1][1]);
 const asset=JSON.parse(await readFile('public/maps/countries-ne50m-v5.1.2.geojson','utf8')) as CountryBoundaries;
 for(const code of ['GB','US','GU','CN','HK','SG'])assert.ok(countryBounds(asset,code),code);
 const uk=countryBounds(asset,'GB')!;assert.ok(uk[0][0]<-8&&uk[1][0]>1&&uk[1][1]>58);
 const us=countryBounds(asset,'US')!;assert.ok(us[0][0]<-100&&us[1][0]<-50);assert.equal(countryBounds(asset,'ZZ'),null);
});
test('map failures are operational errors rather than empty statistics',async()=>{
 const client=createClient<Database>('https://fixture.invalid','fixture-key',{global:{fetch:async()=>Response.json({error:'Unavailable'},{status:503})}});
 await assert.rejects(queryWorldMap(client),/destinations unavailable/);
});

test('self-hosted map assets retain required country/territory identifiers and the matching vendor worker',async()=>{
 const {createHash}=await import('node:crypto');
 const asset=await readFile('public/maps/countries-ne50m-v5.1.2.geojson');
 const manifest=JSON.parse(await readFile('public/maps/natural-earth-manifest.json','utf8'));
 assert.equal(asset.length,manifest.bytes);assert.equal(createHash('sha256').update(asset).digest('hex'),manifest.sha256);
 const features=(JSON.parse(asset.toString()) as CountryBoundaries).features;
 assert.ok(features.filter(row=>row.properties.code==='GB').length>=4);
 for(const code of ['US','GU','CN','HK','SG'])assert.ok(features.some(row=>row.properties.code===code),code);
 assert.deepEqual(await readFile('public/maps/maplibre-worker-v6.22.0.mjs'),await readFile('node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs'));
 assert.match(await readFile('public/maps/LICENSE-maplibre.txt','utf8'),/Redistribution and use/);
});

test('actual anon map retrieval includes Singapore, excludes Draft/Hotel-only destinations and preserves missing coordinates',async()=>{
 const db=await fixture();try{
 await db.exec("update public.countries set code='SG' where code='VC'");
 const country=(await db.query<{id:string}>("select id from public.countries where code='SG'")).rows[0].id;
 const second=randomUUID(),draft=randomUUID(),hotelOnly=randomUUID();
 for(const [id,name]of [[second,'Singapore neighbourhood'],[draft,'Draft only'],[hotelOnly,'Hotel only']])await db.query('insert into public.cities(id,country_id,name,slug) values($1,$2,$3,$4)',[id,country,name,name.toLowerCase().replaceAll(' ','-')]);
 const secondPhoto=randomUUID();
 for(const [id,c,status]of [[secondPhoto,second,'published'],[randomUUID(),draft,'draft']])await db.query("insert into public.photos(id,filename,storage_key,file_hash,width,height,file_size,classification,context,status,processing_status,city_id) values($1::uuid,'fixture.jpg',$1::text,repeat('a',64),800,600,100,'record','travel',$3,'ready',$2)",[id,c,status]);
 await db.query("update public.hotels set city_id=$1 where status='published'",[hotelOnly]);
 const client=createAnonymousClient(db);
 let result=await queryWorldMap(client);
 assert.deepEqual(new Set(result.destinations.map(row=>row.id)),new Set([city,second]));
 assert.equal(result.statistics.destinations,2);assert.equal(result.statistics.countries,1);assert.equal(result.markers.length,0);
 assert.ok(result.destinations.every(row=>row.countryCode==='SG'&&row.url==='/singapore'));
 await db.query('update public.cities set latitude=1.35,longitude=103.82 where id=any($1::uuid[])',[[city,second]]);
 result=await queryWorldMap(client);assert.equal(result.markers.length,1);assert.equal(result.markers[0].url,'/singapore');assert.equal(result.statistics.mappedDestinations,2);
 await db.query("update public.photos set status='draft' where id=$1",[secondPhoto]);
 result=await queryWorldMap(client);assert.deepEqual(result.destinations.map(row=>row.id),[city]);
 assert.doesNotMatch(JSON.stringify(result),/coordinate_source|geonames_id|filename|file_hash|storage_key/);
 }finally{await db.close();}
});
