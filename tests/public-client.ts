import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import type { PGlite } from '@electric-sql/pglite';
import type { Database } from '../src/types/database';
import { asRole } from './database';
export function createAnonymousClient(db: PGlite, requests: string[] = []) {
  return createClient<Database>('https://fixture.supabase.co', 'anonymous-fixture-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: createAnonymousFetch(db,requests) },
  });
}
export function createAnonymousFetch(db: PGlite, requests: string[] = [], key = 'anonymous-fixture-key'): typeof fetch {
  let pending: Promise<unknown> = Promise.resolve();
  return async (input, init) => {

      const url = new URL(String(input));
      assert.equal(new Headers(init?.headers).get('authorization'), `Bearer ${key}`);
      const table = url.pathname.split('/').at(-1)!;
      if(url.pathname.includes('/rpc/')) {
        assert.ok(['public_archive_covers','public_city_collections'].includes(table));
        const args=JSON.parse(String(init?.body));requests.push('rpc:'+table);
        const operation=pending.then(()=>asRole(db,'anon',null,async()=> (await (table==='public_city_collections' ? db.query('select * from public.public_city_collections($1,$2,$3)',[args.p_offset??0,args.p_country_code??null,args.p_city_slug??null]) : db.query('select * from public.public_archive_covers($1::uuid[],$2)',[args.p_parent_ids,args.p_kind]))).rows));
        pending=operation.then(()=>undefined,()=>undefined);
        return new Response(JSON.stringify(await operation),{headers:{'Content-Type':'application/json'}});
      }

      assert.ok(['photos','locations','trips','cities','countries','trip_cities','trip_locations','hotels'].includes(table));
      const rawSelect = url.searchParams.get('select')!;
      if(table==='cities'&&(rawSelect.endsWith('photos!photos_city_id_fkey!inner()')||rawSelect.endsWith('photos!photos_city_id_fkey!inner(id)'))){
        const empty=rawSelect.endsWith('!inner()');
        assert.equal(rawSelect,`id,name,slug,country_id,latitude,longitude,countries!inner(id,name,code),photos!photos_city_id_fkey!inner(${empty?'':'id'})`);
        assert.equal(url.searchParams.get('photos.context'),'eq.travel');assert.equal(url.searchParams.get('photos.status'),'eq.published');assert.equal(url.searchParams.get('photos.limit'),'1');assert.equal(url.searchParams.get('order'),'id.asc');
        requests.push('map:cities');
        // Mirror PostgREST readPlanToQuery/getJoin, not an idealized SELECT 1:
        // an empty embed internally SELECTs *, then omits JSON at aggregation.
        // This matters when anon has column grants but no table-level SELECT.
        const operation=pending.then(()=>asRole(db,'anon',null,async()=>(await db.query(`select c.id,c.name,c.slug,c.country_id,c.latitude::double precision,c.longitude::double precision,jsonb_build_object('id',k.id,'name',k.name,'code',k.code) countries${empty?'':',eligible.photos'}
          from public.cities c join public.countries k on k.id=c.country_id
          inner join lateral (select jsonb_agg(witness) photos from (
            select ${empty?'p.*':'p.id'} from public.photos p
            where p.city_id=c.id and p.context='travel' and p.status='published' limit 1
          ) witness) eligible on eligible.photos is not null
          order by c.id limit $1 offset $2`,[Number(url.searchParams.get('limit')),Number(url.searchParams.get('offset')??0)])).rows));
        pending=operation.then(()=>undefined,()=>undefined);
        try{return Response.json(await operation);}
        catch(error){const denied=error as {code:string;message:string};return Response.json({code:denied.code,message:denied.message},{status:403});}
      }
      if(table==='cities'&&rawSelect.includes('photos!photos_city_id_fkey!inner')){
        assert.equal(rawSelect,'id,name,slug,countries!inner(code,name),photos!photos_city_id_fkey!inner(id,width,height,derivative_profile,classification,featured,caption)');
        assert.equal(url.searchParams.get('photos.context'),'eq.travel');assert.equal(url.searchParams.get('photos.status'),'eq.published');assert.equal(url.searchParams.get('countries.code'),'neq.SG');
        assert.equal(url.searchParams.get('photos.limit'),'4');assert.equal(url.searchParams.get('order'),'name.asc,id.asc');
        assert.equal(url.searchParams.get('photos.order'),'featured.desc,classification.asc,editorial_order.asc.nullslast,captured_at.desc.nullslast,created_at.desc,id.asc');
        requests.push('world:cities');
        const operation=pending.then(()=>asRole(db,'anon',null,async()=>(await db.query(`
          select c.id,c.name,c.slug,jsonb_build_object('code',k.code,'name',k.name) countries,cover.photos
          from public.cities c join public.countries k on k.id=c.country_id
          cross join lateral (select jsonb_agg(to_jsonb(x)) photos from (
            select p.id,p.width,p.height,p.derivative_profile,p.classification,p.featured,p.caption
            from public.photos p where p.city_id=c.id and p.context='travel' and p.status='published'
            order by p.featured desc,p.classification,p.editorial_order nulls last,p.captured_at desc nulls last,p.created_at desc,p.id limit 4
          )x)cover
          where k.code<>'SG' and jsonb_array_length(cover.photos)>0
          order by c.name,c.id limit $1 offset $2`,[Number(url.searchParams.get('limit')),Number(url.searchParams.get('offset')??0)])).rows));
        pending=operation.then(()=>undefined,()=>undefined);
        return Response.json(await operation);
      }
      const singaporePhotoJoin=rawSelect.endsWith(',cities!photos_city_id_fkey!inner(country_id,countries!inner(code))');
      const singaporePlaceJoin=rawSelect.endsWith(',cities!inner(country_id,countries!inner(code))');
      const select=singaporePhotoJoin?rawSelect.split(',cities!photos_city_id_fkey!inner')[0]:singaporePlaceJoin?rawSelect.split(',cities!inner')[0]:rawSelect;
      assert.ok(/^[a-z_,]+$/.test(select));
      requests.push(`${table}:${select}`);
      const values: string[] = []; const conditions: string[] = [];
      for (const [key, value] of url.searchParams) {
        if (['select','order','limit','offset'].includes(key)) continue;
        if(singaporePhotoJoin && key==='cities.countries.code') { values.push(value.slice(3));conditions.push(`exists(select 1 from public.cities c join public.countries k on k.id=c.country_id where c.id=public.photos.city_id and k.code=$${values.length})`);continue; }
        if(singaporePlaceJoin && key==='cities.countries.code') { values.push(value.slice(3));conditions.push(`exists(select 1 from public.cities c join public.countries k on k.id=c.country_id where c.id=public.locations.city_id and k.code=$${values.length})`);continue; }
        assert.ok(/^[a-z_]+$/.test(key));
        if (value.startsWith('eq.')) { values.push(value.slice(3)); conditions.push(`${key}=$${values.length}`); }
        else if (value.startsWith('neq.')) { values.push(value.slice(4)); conditions.push(`${key}<>$${values.length}`); }
        else if (value.startsWith('in.(')) {
          const items = value.slice(4,-1).split(',');
          conditions.push(`${key} in (${items.map((item) => { values.push(item); return `$${values.length}`; }).join(',')})`);
        } else throw new Error('Unexpected filter');
      }
      const ordering = url.searchParams.get('order')?.split(',').map((term) => {
        const [field, direction, nulls] = term.split('.');
        assert.ok(/^[a-z_]+$/.test(field)); assert.ok(['asc','desc'].includes(direction));
        return `${field} ${direction} ${nulls === 'nullslast' ? 'nulls last' : nulls === 'nullsfirst' ? 'nulls first' : ''}`;
      }).join(',');
      const sql = `select ${select} from public.${table}${conditions.length ? ` where ${conditions.join(' and ')}` : ''}${ordering ? ` order by ${ordering}` : ''} limit ${Number(url.searchParams.get('limit') ?? 100)} offset ${Number(url.searchParams.get('offset') ?? 0)}`;
      const operation = pending.then(() => asRole(db, 'anon', null, async () => (await db.query(sql, values)).rows));
      pending = operation.then(() => undefined, () => undefined);
      const rows = await operation;
      // supabase-js maybeSingle requests an array and normalizes zero/one rows.
      return new Response(JSON.stringify(rows), { headers: { 'Content-Type': 'application/json' } });
  };
}
