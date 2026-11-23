import assert from 'node:assert/strict';
import { before, after, beforeEach, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PGlite } from '@electric-sql/pglite';
import { createTestDatabase } from './database';
import { createPhotoEditorClient } from './photo-editor-client';
import { createAnonymousClient } from './public-client';
import { savePhotoEdit } from '../src/lib/photos/edit';
import { queryPhoto } from '../src/lib/data/public-photos';
import { queryCityGallery } from '../src/lib/data/public-cities';
import { deliverPublicImage } from '../src/lib/photos/public-image';
import { Feedback } from '../src/components/admin/form-fields';
const id='70000000-0000-4000-8000-000000000001',hotelPhoto='70000000-0000-4000-8000-000000000003';
const city='20000000-0000-4000-8000-000000000001',nextCity='20000000-0000-4000-8000-000000000002';
let db:PGlite;
before(async()=>{db=await createTestDatabase();});
after(async()=>{await db.close();});
beforeEach(async()=>{
 await db.exec('truncate public.countries,public.cities,public.locations,public.trips,public.trip_cities,public.trip_locations,public.hotels,public.photos,public.import_items,public.import_batches,private.admin_identity,auth.users');
 await db.exec(await readFile('supabase/tests/fixtures.sql','utf8'));
 await db.query("update public.photos set status='draft',featured=false,trip_id=null,location_id=null where id=$1",[id]);
});
function form(overrides:Record<string,string>={}){
 const f=new FormData();for(const[key,value]of Object.entries({context:'travel',city_id:city,hotel_id:'',status:'draft',classification:'nice',featured:'',caption:'',description:'',editorial_order:'',...overrides}))f.set(key,value);return f;
}
test('existing City-only photo publishes and withdraws immediately under actual anonymous RLS',async()=>{
 const client=createPhotoEditorClient(db),anonymous=createAnonymousClient(db);
 const result=await savePhotoEdit(client,id,form({status:'published'}));
 assert.equal(result.error,undefined);assert.equal(result.savedPhoto?.status,'published');assert.ok(result.savedRevision);
 assert.equal((await queryPhoto(anonymous,id))?.city_id,city);
 const cityPage=await queryCityGallery(anonymous,'VC','city',1);
 assert.ok(cityPage?.hero.id===id||cityPage?.photos.some(p=>p.id===id));
 const deps={visible:async(photoId:string)=>!!await queryPhoto(anonymous,photoId),media:async()=>({body:new Response('WebP').body!,contentType:'image/webp'}),missing:()=>false};
 assert.equal((await deliverPublicImage(id,'large',deps)).status,200);
 const draft=await savePhotoEdit(client,id,form());assert.equal(draft.savedPhoto?.status,'draft');assert.notEqual(draft.savedRevision,result.savedRevision);
 assert.equal(await queryPhoto(anonymous,id),null);assert.equal((await deliverPublicImage(id,'large',deps)).status,404);
 const after=await queryCityGallery(anonymous,'VC','city',1);assert.ok(after?.hero.id!==id);assert.ok(!after?.photos.some(p=>p.id===id));
 assert.equal((await deliverPublicImage(id,'source',deps)).status,404);
});
test('missing City gives actionable validation without mutating the Draft',async()=>{
 await db.query('update public.photos set city_id=null where id=$1',[id]);
 const result=await savePhotoEdit(createPhotoEditorClient(db),id,form({status:'published',city_id:''}));
 assert.match(result.errors?.city_id??'',/Choose a City/);assert.equal(result.savedPhoto,undefined);
 assert.equal((await db.query<{status:string}>('select status from public.photos where id=$1',[id])).rows[0].status,'draft');
 assert.equal((await savePhotoEdit(createPhotoEditorClient(db),id,form({city_id:''}))).savedPhoto?.city_id,null);
});
test('City, Nice/Record and metadata edits return the actual persisted snapshot, not source/private data',async()=>{
 const result=await savePhotoEdit(createPhotoEditorClient(db),id,form({city_id:nextCity,classification:'record',caption:'  A caption  ',description:'New description',editorial_order:'7'}));
 assert.ok(result.savedPhoto);assert.equal(result.savedPhoto.city_id,nextCity);assert.equal(result.savedPhoto.classification,'record');assert.equal(result.savedPhoto.caption,'A caption');
 const reload=await createPhotoEditorClient(db).from('photos').select('id,context,city_id,hotel_id,status,classification,featured,caption,description,editorial_order').eq('id',id).single();
 assert.deepEqual(result.savedPhoto,reload.data);assert.equal(result.savedPhoto.editorial_order,7);
 assert.doesNotMatch(JSON.stringify(result),/latitude|longitude|file_hash|storage_key|processing_status/);
 const nice=await savePhotoEdit(createPhotoEditorClient(db),id,form({classification:'nice'}));assert.equal(nice.savedPhoto?.classification,'nice');
});
test('invalid/failed updates return visible errors and never report success',async()=>{
 await db.exec(`create function public.reject_test_edit() returns trigger language plpgsql as $$ begin raise check_violation; end; $$; create trigger reject_test_edit before update on public.photos for each row execute function public.reject_test_edit();`);
 const result=await savePhotoEdit(createPhotoEditorClient(db),id,form({caption:'Preserved'}));
 await db.exec('drop trigger reject_test_edit on public.photos; drop function public.reject_test_edit()');
 assert.equal(result.errors,undefined); // Actual database failure, not input validation.
 assert.ok(result.error);assert.equal(result.savedPhoto,undefined);assert.equal(result.message,undefined);assert.equal(result.values?.caption,'Preserved');
 assert.match(renderToStaticMarkup(createElement(Feedback,{state:result})),/role="alert"/);
 const invalid=await savePhotoEdit(createPhotoEditorClient(db),id,form({city_id:'not-a-city'}));assert.ok(invalid.error);assert.equal(invalid.savedPhoto,undefined);
 for(const updateResponse of ['missing','lost'] as const){
  const uncertain=await savePhotoEdit(createPhotoEditorClient(db,{updateResponse}),id,form());assert.match(uncertain.error??'',/Reload the photo/);assert.equal(uncertain.message,undefined);assert.equal(uncertain.savedPhoto,undefined);
 }
});
test('Hotel editing remains Hotel-only and requires the Published Hotel parent',async()=>{
 const f=form({context:'hotel',city_id:'',hotel_id:'50000000-0000-4000-8000-000000000001',status:'published',caption:'Hotel caption'});
 const result=await savePhotoEdit(createPhotoEditorClient(db),hotelPhoto,f);
 assert.equal(result.savedPhoto?.context,'hotel');assert.equal(result.savedPhoto.city_id,null);assert.equal(result.savedPhoto.caption,'Hotel caption');
 await db.exec("update public.hotels set status='draft'");
 const rejected=await savePhotoEdit(createPhotoEditorClient(db),hotelPhoto,f);assert.match(rejected.error??'',/published Hotel/);assert.equal(rejected.savedPhoto,undefined);
});
test('unrelated sessions cannot save and legacy parent withdrawal/privacy are unchanged',async()=>{
 const rejected=await savePhotoEdit(createPhotoEditorClient(db,{userId:'00000000-0000-4000-8000-000000000002'}),id,form({status:'published'}));assert.ok(rejected.error);assert.equal(rejected.savedPhoto,undefined);
 await db.query("update public.photos set trip_id='30000000-0000-4000-8000-000000000002',location_id='40000000-0000-4000-8000-000000000001' where id=$1",[id]);
 const result=await savePhotoEdit(createPhotoEditorClient(db),id,form({status:'published'}));assert.equal(result.savedPhoto?.status,'published');assert.equal(await queryPhoto(createAnonymousClient(db),id),null);
});
