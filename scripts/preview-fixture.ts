// Local-only disposable public data fixture. Never run against hosted Supabase.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createTestDatabase,asRole} from '../tests/database';
import {createAnonymousFetch} from '../tests/public-client';
const db=await createTestDatabase();await db.exec(await readFile('supabase/tests/fixtures.sql','utf8'));
await db.exec("update public.countries set code='SG' where code='VC'; update public.photos set latitude=1.23456789,longitude=103.98765432 where id='70000000-0000-4000-8000-000000000003'; update public.hotels set rating=4,review_text='A current personal review. A quiet second paragraph.',recommended_business=true where slug='published-hotel';");
if(process.env.LOCAL_FIXTURE_PHOTO_EDIT==='1') await db.exec(`
 update public.photos set status='draft',featured=false,trip_id=null,location_id=null where filename='nice.jpg';
 create function public.reject_fixture_edit() returns trigger language plpgsql as $$ begin
   if new.caption='Reject photo edit fixture' then raise check_violation using message='Synthetic rejected update'; end if;
   return new;
 end; $$;
 create trigger fixture_rejected_edit before update on public.photos for each row execute function public.reject_fixture_edit();
`);
// Optional synthetic World cards for responsive/rotation browser checks only.
if(process.env.LOCAL_FIXTURE_WORLD==='1'){
 await db.exec("insert into public.countries(id,name,code,slug)values('10000000-0000-4000-8000-000000000003','World Country','WC','world-country')");
 for(const [index,name]of ['Athens','Berlin','Kaunas','London'].entries()){
  const city=`20000000-0000-4000-8000-${String(index+10).padStart(12,'0')}`;
  await db.query("insert into public.cities(id,country_id,name,slug)values($1,'10000000-0000-4000-8000-000000000003',$2,$3)",[city,name,name.toLowerCase()]);
  for(let n=0;n<(index===0?2:1);n++){
   const id=`70000000-0000-4000-8000-${String(100+index*10+n).padStart(12,'0')}`;
   await db.query("insert into public.photos(id,filename,storage_key,file_hash,width,height,file_size,classification,context,status,processing_status,city_id,featured,editorial_order)values($1::uuid,'world.jpg',$1::text,repeat('c',64),$2,$3,100,$4,'travel','published','ready',$5,$6,$7)",[id,n===1||index===1?800:index===2?2400:1200,n===1||index===1?1200:800,index===2?'record':'nice',city,index<2,n]);
  }
 }
}
if(process.env.LOCAL_FIXTURE_MANAGER==='1'){
 for(let n=0;n<65;n++)await db.query("insert into public.photos(id,filename,storage_key,file_hash,width,height,file_size,classification,context,status,processing_status,city_id)values($1::uuid,$2,$1::text,repeat('d',64),800,600,100,'nice','travel','draft','ready',$3)",[
  `80000000-0000-4000-8000-${String(n).padStart(12,'0')}`,n===0?'manager-unassigned.jpg':`manager-${String(n).padStart(2,'0')}.jpg`,n===0?null:'20000000-0000-4000-8000-000000000001']);
}
const transport=createAnonymousFetch(db,[],'sb_publishable_fixture_only');
const server=createServer(async(req,res)=>{
 try{
  const adminId='00000000-0000-4000-8000-000000000001';
  const token=process.env.LOCAL_FIXTURE_ADMIN_TOKEN;
  const admin=!!token && req.headers.authorization===`Bearer ${token}`;
  if(admin && req.url?.startsWith('/auth/v1/user')){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({id:adminId,aud:'authenticated',role:'authenticated',email:'fixture@example.invalid',app_metadata:{},user_metadata:{}}));return;}
  if(admin && req.url?.startsWith('/rest/v1/rpc/is_admin')){const rows=await asRole(db,'authenticated',adminId,()=>db.query<{is_admin:boolean}>('select public.is_admin()'));res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(rows.rows[0].is_admin));return;}
  if(admin && req.method==='PATCH' && req.url?.startsWith('/rest/v1/photos?')){
   const url=new URL('http://localhost'+req.url),chunks:Buffer[]=[];for await(const part of req)chunks.push(Buffer.from(part));
   const record=JSON.parse(Buffer.concat(chunks).toString());
   const keys=Object.keys(record);if(!keys.every(key=>['context','hotel_id','classification','status','featured','city_id','caption','description','editorial_order','trip_id','location_id'].includes(key)))throw new Error('Invalid fixture update');
   const values:unknown[]=keys.map(key=>record[key]);const where:string[]=[];
   for(const [key,value] of url.searchParams){if(key==='select')continue;if(!['id','processing_status'].includes(key)||!value.startsWith('eq.'))throw new Error('Invalid fixture update filter');values.push(value.slice(3));where.push(`${key}=$${values.length}`);}
   if(!where.length)throw new Error('Fixture update needs a filter');
   try{
    const result=await asRole(db,'authenticated',adminId,()=>db.query<Record<string,unknown>>(`update public.photos set ${keys.map((key,i)=>key+'=$'+(i+1)).join(',')} where ${where.join(' and ')} returning *`,values));
    const select=url.searchParams.get('select')??'*';if(!/^(\*|[a-z_,]+)$/.test(select))throw new Error('Invalid fixture update projection');
    if(result.rows.length!==1){res.writeHead(406,{'Content-Type':'application/json'});res.end(JSON.stringify({code:'PGRST116',message:'No single row'}));return;}
    const row=result.rows[0];res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(select==='*'?row:Object.fromEntries(select.split(',').map(key=>[key,row[key]]))));return;
   }catch(error){const e=error as {code?:string;message:string};res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({code:e.code,message:e.message}));return;}
  }
  if(admin && req.url?.startsWith('/rest/v1/') && ['GET','HEAD'].includes(req.method??'')){
   const url=new URL('http://localhost'+req.url),table=url.pathname.split('/').at(-1)!;
   if(!['hotels','photos','countries','cities','trips','import_items','import_batches'].includes(table))throw new Error('Unknown fixture table');
   const select=url.searchParams.get('select')??'*';if(!/^(\*|[a-z_,]+)$/.test(select))throw new Error('Invalid fixture projection');
   const values:string[]=[],where:string[]=[];
   for(const [key,value] of url.searchParams){
    if(['select','order','limit','offset'].includes(key))continue;
    if(key==='or'){
     const parts=[...value.matchAll(/(city_id|hotel_id)\.in\.\(([a-f0-9,-]+)\)/g)];
     if(!parts.length)throw new Error('Invalid fixture geography');
     const clauses=parts.map(part=>{const placeholders=part[2].split(',').map(id=>{values.push(id);return '$'+values.length;});return `${part[1]} in (${placeholders.join(',')})`;});
     where.push('('+clauses.join(' or ')+')');continue;
    }
    if(!/^[a-z_]+$/.test(key))throw new Error('Invalid fixture filter');
    if(value.startsWith('eq.')){values.push(value.slice(3));where.push(`${key}=$${values.length}`);}
    else if(key==='filename'&&value.startsWith('ilike.')){values.push(value.slice(6));where.push(`filename ilike $${values.length}`);}
    else throw new Error('Invalid fixture operator');
   }
   const filter=where.length?' where '+where.join(' and '):'';
   const order=(url.searchParams.get('order')??'').split(',').filter(Boolean).map(part=>{
    const [key,direction,nulls]=part.split('.');if(!/^[a-z_]+$/.test(key)||!['asc','desc'].includes(direction))throw new Error('Invalid fixture ordering');
    return key+' '+direction+(nulls==='nullslast'?' nulls last':nulls==='nullsfirst'?' nulls first':'');
   });
   const sort=order.length?' order by '+order.join(','):'';
   const rows=await asRole(db,'authenticated',adminId,()=>db.query(`select ${select} from public.${table}${filter}${sort} limit ${Number(url.searchParams.get('limit')??500)} offset ${Number(url.searchParams.get('offset')??0)}`,values));
   const count=await db.query<{n:number}>(`select count(*)::integer n from public.${table}${filter}`,values);
   res.writeHead(200,{'Content-Type':'application/json','Content-Range':`0-${rows.rows.length-1}/${count.rows[0].n}`});res.end(req.method==='HEAD'?'':JSON.stringify(String(req.headers.accept).includes('vnd.pgrst.object')?rows.rows[0]:rows.rows));return;
  }
  if(req.url?.startsWith('/auth/')){res.writeHead(401,{'Content-Type':'application/json'});res.end('{"message":"Fixture has no session"}');return;}
  const chunks:Buffer[]=[];for await(const part of req)chunks.push(Buffer.from(part));
  const result=await transport('http://127.0.0.1:54329'+req.url,{method:req.method,headers:req.headers as HeadersInit,body:chunks.length?Buffer.concat(chunks).toString():undefined});
  res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
 }catch{res.writeHead(500,{'Content-Type':'application/json'});res.end('{"message":"Fixture query failed"}');}
});
server.listen(54329,'127.0.0.1',()=>console.log('Disposable public fixture listening on 54329'));
async function close(){server.close();await db.close();process.exit(0);}
process.on('SIGTERM',close);process.on('SIGINT',close);
