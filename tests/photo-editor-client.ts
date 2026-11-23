// Local-only PostgREST subset for the actual supabase-js photo editor requests.
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import type { PGlite } from '@electric-sql/pglite';
import type { Database } from '../src/types/database';
import { asRole } from './database';
export const fixtureAdmin = '00000000-0000-4000-8000-000000000001';
export function createPhotoEditorClient(db:PGlite, options:{userId?:string; updateResponse?:'missing'|'lost'}={}) {
  const client=createClient<Database>('https://fixture.supabase.co','fixture-key',{
    auth:{persistSession:false,autoRefreshToken:false},
    global:{fetch:async(input,init)=>{
      const url=new URL(String(input)),table=url.pathname.split('/').at(-1)!;
      assert.ok(['photos','cities','hotels'].includes(table));
      const select=url.searchParams.get('select')??'*';assert.match(select,/^(\*|[a-z_,]+)$/);
      const values:unknown[]=[],where:string[]=[];
      let sql=`select ${select} from public.${table}`;
      const update=init?.method==='PATCH';
      if(update){
        assert.equal(table,'photos');
        const record=JSON.parse(String(init?.body));const fields=Object.keys(record);
        assert.ok(fields.every(field=>['context','city_id','hotel_id','trip_id','location_id','status','classification','featured','caption','description','editorial_order'].includes(field)));
        sql=`update public.photos set ${fields.map(field=>{values.push(record[field]);return `${field}=$${values.length}`;}).join(',')}`;
      }
      for(const[key,value]of url.searchParams){
        if(key==='select')continue;
        assert.ok(['id','processing_status'].includes(key));assert.ok(value.startsWith('eq.'));
        values.push(value.slice(3));where.push(`${key}=$${values.length}`);
      }
      assert.ok(where.length);
      sql+=' where '+where.join(' and ')+(update?` returning ${select}`:'');
      try{
        const result=await asRole(db,'authenticated',options.userId??fixtureAdmin,()=>db.query(sql,values));
        if(update&&options.updateResponse==='lost')throw new Error('Lost commit response');
        if(update&&options.updateResponse==='missing')return Response.json(null);
        const single=new Headers(init?.headers).get('Accept')?.includes('vnd.pgrst.object');
        if(single&&result.rows.length!==1)return Response.json({code:'PGRST116',message:'No single row'},{status:406});
        return Response.json(single?result.rows[0]:result.rows);
      }catch(error){
        if(error instanceof Error&&error.message==='Lost commit response')throw error;
        const e=error as {code?:string;message:string};return Response.json({code:e.code,message:e.message},{status:400});
      }
    }},
  });
  return client;
}
