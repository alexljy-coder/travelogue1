import assert from 'node:assert/strict';
import {before,after,beforeEach,test} from 'node:test';
import {readFile} from 'node:fs/promises';
import type {PGlite} from '@electric-sql/pglite';
import {createTestDatabase,asRole} from './database';
import {lookupDestination,validateGeographicalCoordinates} from '../src/lib/geography/dataset';
import {normalizePlace,coordinatesInput,emptyCoordinates} from '../src/lib/geography/model';
const admin='00000000-0000-4000-8000-000000000001',city='20000000-0000-4000-8000-000000000001';
let db:PGlite;
before(async()=>{db=await createTestDatabase();});after(async()=>db.close());
beforeEach(async()=>{await db.exec('truncate public.countries,public.cities,public.locations,public.trips,public.trip_cities,public.trip_locations,public.hotels,public.photos,public.import_items,public.import_batches,private.admin_identity,auth.users');await db.exec(await readFile('supabase/tests/fixtures.sql','utf8'));});
const owner=<T>(run:()=>Promise<T>)=>asRole(db,'authenticated',admin,run);
test('existing nullable City coordinate fields/ranges/pairs and new provenance are enforced without requiring a source for legacy points',async()=>owner(async()=>{
 assert.ok((await db.query('select id from public.cities where latitude is null')).rows.length);
 for(const [lat,lon]of [[91,0],[-91,0],[0,181],[0,-181],[null,0],[0,null]])await assert.rejects(db.query('update public.cities set latitude=$1,longitude=$2 where id=$3',[lat,lon,city]));
 await db.query('update public.cities set latitude=0,longitude=0 where id=$1',[city]);
 for(const sql of ["coordinate_source='geonames'","geonames_id=123,coordinate_source=null","geonames_id=-1,coordinate_source='geonames'","coordinate_source='unknown'"])await assert.rejects(db.query(`update public.cities set ${sql} where id=$1`,[city]));
 await db.query("update public.cities set coordinate_source='manual' where id=$1",[city]);
 await assert.rejects(db.query('update public.cities set latitude=null,longitude=null where id=$1',[city]));
}));
test('coordinate approval locks snapshots and requires explicit replacement of manual points',async()=>owner(async()=>{
 const args=[city,51.5,-0.12,'manual',null,null,null,null,null,false];
 await db.query('select public.admin_set_city_coordinates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',args);
 await assert.rejects(db.query('select public.admin_set_city_coordinates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',args),/changed/);
 const replacement=[city,52,0,'manual',null,51.5,-0.12,'manual',null,false];
 await assert.rejects(db.query('select public.admin_set_city_coordinates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',replacement),/Explicit approval/);
 replacement[9]=true;await db.query('select public.admin_set_city_coordinates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',replacement);
 assert.equal(Number((await db.query<{latitude:number}>('select latitude from public.cities where id=$1',[city])).rows[0].latitude),52);
}));
test('City creation saves provenance atomically and never overwrites reused identities or manual coordinates',async()=>owner(async()=>{
 const args=['Test Geo City','test-geo-city','10000000-0000-4000-8000-000000000001',null,null,null,12,34,'geonames',598316];
 const sql='select public.admin_create_city($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as id';
 const first=(await db.query<{id:string}>(sql,args)).rows[0].id;
 const row=(await db.query<{coordinate_source:string;geonames_id:number}>('select coordinate_source,geonames_id from public.cities where id=$1',[first])).rows[0];assert.equal(row.coordinate_source,'geonames');assert.equal(Number(row.geonames_id),598316);
 const reused=(await db.query<{id:string}>(sql,[...args.slice(0,6),0,0,'manual',null])).rows[0].id;assert.equal(reused,first);
 assert.equal(Number((await db.query<{latitude:number}>('select latitude from public.cities where id=$1',[first])).rows[0].latitude),12);
 const blank=(await db.query<{id:string}>("select public.admin_create_city('No coordinates','no-coordinates',$1) as id",[args[2]])).rows[0].id;
 assert.equal((await db.query<{latitude:number|null}>('select latitude from public.cities where id=$1',[blank])).rows[0].latitude,null);
}));
test('coordinate RPCs reject anonymous and unrelated users; public source metadata and Photo GPS remain private',async()=>{
 for(const [role,user]of [['anon',null],['authenticated','00000000-0000-4000-8000-000000000002']] as const)await asRole(db,role,user,async()=>{
  await assert.rejects(db.query('select public.admin_set_city_coordinates($1,1,2,\'manual\',null,null,null,null,null,false)',[city]));
  await assert.rejects(db.query("select public.admin_create_city('Private','private',$1,null,null,null,1,2,'manual',null)",['10000000-0000-4000-8000-000000000001']));
 });
 await asRole(db,'anon',null,async()=>{await assert.rejects(db.query('select coordinate_source,geonames_id from public.cities'));await assert.rejects(db.query('select latitude,longitude from public.photos'));});
});
test('country-scoped exact aliases, Unicode and transliteration match without fuzzy acceptance',async()=>{
 assert.equal(normalizePlace('São Paulo'),normalizePlace('Sao-Paulo'));
 for(const [name,code]of [['Kaunas','LT'],['Beijing','CN'],['北京','CN'],['München','DE'],['Munich','DE']]){
  const result=await lookupDestination({name,countryCode:code});assert.ok(result.candidates.length,name);assert.ok(result.candidates.every(row=>row.countryCode===code));assert.equal(result.status,'unambiguous',name);
 }
 const accented=await lookupDestination({name:'São Paulo',countryCode:'BR'}),ascii=await lookupDestination({name:'Sao Paulo',countryCode:'BR'});assert.ok(accented.candidates.length);assert.deepEqual(accented.candidates.map(c=>c.id),ascii.candidates.map(c=>c.id));
 const kaunas=await lookupDestination({name:'Kaunas',countryCode:'LT'});assert.equal(kaunas.candidates[0].id,598316);
 assert.equal((await lookupDestination({name:'Kaunas',countryCode:'JP'})).status,'none');
 assert.equal((await lookupDestination({name:'Kauunas',countryCode:'LT'})).status,'none');
 assert.equal((await lookupDestination({name:'Made Up Destination',countryCode:'GB'})).status,'none');
});
test('same-name cities and ambiguous administrative/island/territory matches require explicit choice',async()=>{
 const gb=await lookupDestination({name:'London',countryCode:'GB'}),ca=await lookupDestination({name:'London',countryCode:'CA'});
 assert.equal(gb.status,'ambiguous');assert.ok(ca.candidates.length);assert.ok(ca.candidates.every(row=>row.countryCode==='CA'));
 const springfield=await lookupDestination({name:'Springfield',countryCode:'US'});assert.equal(springfield.status,'ambiguous');assert.ok(springfield.total>1);assert.ok(springfield.candidates.length<=20);
 for(const [name,code]of [['Guam','GU'],['Hong Kong','HK'],['Langkawi','MY'],['Phu Quoc','VN']]){const result=await lookupDestination({name,countryCode:code});assert.equal(result.status,'ambiguous',name);assert.ok(result.candidates.every(row=>row.countryCode===code));assert.ok(result.candidates.every(row=>row.region!==undefined&&row.feature&&Number.isFinite(row.latitude)));}
 const cotswolds=await lookupDestination({name:'Cotswolds',countryCode:'GB'});assert.equal(cotswolds.status,'unambiguous');assert.equal(cotswolds.candidates[0].feature,'T.HLLS');
 const cn=await lookupDestination({name:'Hong Kong',countryCode:'CN'});assert.ok(cn.candidates.every(row=>row.countryCode==='CN'));
});
test('server verifies GeoNames identifier/country/coordinates and manual/no-coordinate workflows need no dataset reads',async()=>{
 const found=(await lookupDestination({name:'Kaunas',countryCode:'LT'})).candidates[0];
 const value={latitude:found.latitude,longitude:found.longitude,coordinate_source:'geonames',geonames_id:found.id};
 assert.deepEqual(await validateGeographicalCoordinates(value,'LT'),value);
 await assert.rejects(validateGeographicalCoordinates(value,'JP'));
 await assert.rejects(validateGeographicalCoordinates({...value,latitude:0},'LT'));
 assert.deepEqual(await validateGeographicalCoordinates(emptyCoordinates,'ZZ'),emptyCoordinates);
 assert.deepEqual(await validateGeographicalCoordinates({latitude:0,longitude:0,coordinate_source:'manual',geonames_id:null},'ZZ'),{latitude:0,longitude:0,coordinate_source:'manual',geonames_id:null});
 assert.equal(coordinatesInput.safeParse({...emptyCoordinates,latitude:1}).success,false);
});
test('forward migration preserves existing City coordinates/identity and all Photo relationships',async()=>{
 const old=await createTestDatabase('20261218000100_admin_photo_batches.sql');try{
  await old.exec(await readFile('supabase/tests/fixtures.sql','utf8'));await old.query('update public.cities set latitude=1,longitude=103 where id=$1',[city]);
  const before=await old.query('select id,country_id,name,slug,latitude,longitude from public.cities order by id');
  const photos=await old.query('select * from public.photos order by id');
  await old.exec(await readFile('supabase/migrations/20261219000100_city_geographical_foundation.sql','utf8'));
  assert.deepEqual((await old.query('select id,country_id,name,slug,latitude,longitude from public.cities order by id')).rows,before.rows);
  assert.deepEqual((await old.query('select * from public.photos order by id')).rows,photos.rows);
  assert.ok((await old.query<{coordinate_source:string|null;geonames_id:number|null}>('select coordinate_source,geonames_id from public.cities')).rows.every(row=>row.coordinate_source===null&&row.geonames_id===null));
 }finally{await old.close();}
});

test('packaged country shards match the recorded manifest and remain server assets',async()=>{
 const {createHash}=await import('node:crypto');
 const manifest=JSON.parse(await readFile('data/geography/manifest.json','utf8')) as {countries:{file:string;bytes:number;sha256:string;records:number}[];records:number;bytes:number};
 let bytes=0,records=0;
 for(const country of manifest.countries){const data=await readFile('data/geography/'+country.file);assert.equal(data.length,country.bytes);assert.equal(createHash('sha256').update(data).digest('hex'),country.sha256);bytes+=data.length;records+=country.records;}
 assert.equal(bytes,manifest.bytes);assert.equal(records,manifest.records);
 assert.match(await readFile('next.config.ts','utf8'),/outputFileTracingIncludes/);
});

test('feature-aware abbreviations preserve real ambiguity without preferring populated places',async()=>{
 const {matchCandidates,lookupAliases}=await import('../src/lib/geography/model');
 const base={countryCode:'US',countryName:'United States',region:'Utah',latitude:37,longitude:-113,featureName:'park'};
 const park={...base,id:1,name:'Example National Park',feature:'L.PRK',aliases:['Example National Park']};
 const town={...base,id:2,name:'Example',feature:'P.PPL',aliases:['Example']};
 assert.deepEqual(lookupAliases(park),['Example National Park','Example']);
 assert.equal(matchCandidates([park,town],'Example','US').status,'ambiguous');
 assert.equal(matchCandidates([park,town],'Example National Park','US').candidates[0].id,1);
 assert.equal(matchCandidates([park,town],'Example','AU').status,'none');
 const mountain={...park,countryCode:'JP',feature:'T.VLC',aliases:['Example-san']};
 const lake={...park,countryCode:'JP',feature:'H.LKC',aliases:['Example-ko']};
 assert.ok(lookupAliases(mountain).includes('Mount Example'));assert.ok(lookupAliases(lake).includes('Lake Example'));
 assert.ok(!lookupAliases({...mountain,feature:'P.PPL'}).includes('Mount Example'));
});

test('requested parks, islands, regions, mountains and lakes resolve from the generated GeoNames snapshot',async()=>{
 for(const [countryCode,names] of Object.entries({
  US:['Zion National Park','Yosemite National Park','Yellowstone National Park','Grand Canyon National Park','Bryce Canyon National Park','Death Valley National Park','Monument Valley'],
  AU:['Blue Mountains','Uluru','Kakadu National Park','Grampians National Park','Cradle Mountain','Rottnest Island','Margaret River','Great Ocean Road'],
  GB:['Cotswolds'],MY:['Langkawi'],VN:['Phu Quoc'],JP:['Mount Fuji','Lake Toya'],
 }))for(const name of names){const result=await lookupDestination({name,countryCode});assert.notEqual(result.status,'none',name);assert.ok(result.candidates.every(row=>row.countryCode===countryCode));}
 const abbreviated=await lookupDestination({name:'Zion',countryCode:'US'});assert.equal(abbreviated.status,'ambiguous');assert.ok(abbreviated.candidates.some(row=>row.feature==='L.PRK'));
 const islands=await lookupDestination({name:'Langkawi',countryCode:'MY'});assert.ok(islands.candidates.some(row=>row.feature==='T.ISL'));assert.ok(islands.candidates.some(row=>row.feature==='T.ISLS'));
 const manifest=JSON.parse(await readFile('data/geography/manifest.json','utf8'));
 assert.ok(manifest.selectedFeatureCodes.L.includes('RESN'));assert.ok(manifest.selectedFeatureCodes.T.includes('VLC'));assert.ok(manifest.selectedFeatureCodes.H.includes('LKC'));
});
