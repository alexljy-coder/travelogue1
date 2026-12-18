import {createPublicClient} from '@/lib/supabase/public';
import {queryWorldMap} from '@/lib/data/public-map';
export const dynamic='force-dynamic';
export async function GET(){
 const headers={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff'};
 try{return Response.json(await queryWorldMap(createPublicClient()),{headers});}
 catch{return Response.json({error:'World map destinations are temporarily unavailable.'},{status:503,headers});}
}
