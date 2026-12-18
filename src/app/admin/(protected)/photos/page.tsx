import Link from 'next/link';
import { requireAdmin } from '@/lib/auth/require-admin';
import { getGeography, getPhotoCatalog } from '@/lib/admin/queries';
import { PhotoManager } from '@/components/admin/photo-manager';
import { managerProjection, type ManagerPhoto } from '@/lib/photos/manager';
import { uuidSchema } from '@/lib/validation/content';
import { notFound } from 'next/navigation';

export const maxDuration=120;
export default async function PhotosPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}) {
  const {client}=await requireAdmin();
  const q=await searchParams;
  for(const key of ['country','city','hotel'])if(q[key]&&!uuidSchema.safeParse(q[key]).success)notFound();
  const page=Math.max(1,Math.min(100000,Number.parseInt(q.page??'1')||1));
  const size=[30,60,100].includes(Number(q.size))?Number(q.size):30;
  const [{countries,cities},{hotels}]=await Promise.all([getGeography(client),getPhotoCatalog(client)]);
  let request=client.from('photos').select(managerProjection,{count:'exact'});
  if(q.hotel)request=request.eq('hotel_id',q.hotel).eq('context','hotel');
  if(q.country||q.city){
    const matching=cities.filter(c=>(!q.country||c.country_id===q.country)&&(!q.city||c.id===q.city));
    const cityIds=new Set(matching.map(c=>c.id));
    const hotelIds=hotels.filter(h=>cityIds.has(h.city_id)).map(h=>h.id);
    // Catalog IDs only, never a scan of the photo archive. UUID inputs cannot
    // inject PostgREST syntax. Hotel ownership remains unchanged.
    const clauses=[...cityIds].length?[`city_id.in.(${[...cityIds].join(',')})`]:[];
    if(hotelIds.length)clauses.push(`hotel_id.in.(${hotelIds.join(',')})`);
    request=clauses.length?request.or(clauses.join(',')):request.eq('id','00000000-0000-0000-0000-000000000000');
  }
  if(q.status==='draft'||q.status==='published')request=request.eq('status',q.status);
  if(q.classification==='nice'||q.classification==='record')request=request.eq('classification',q.classification);
  if(q.featured==='yes'||q.featured==='no')request=request.eq('featured',q.featured==='yes');
  if(q.filename)request=request.ilike('filename',`%${q.filename.slice(0,200).replace(/[\\%_]/g,'\\$&')}%`);
  const capture=q.sort==='capture';
  const {data,count,error}=await request.order(capture?'captured_at':'created_at',{ascending:false,nullsFirst:false}).order('id').range((page-1)*size,page*size-1);
  if(error||!data)throw new Error('Unable to load Photos. Reload or check the active filters.');
  const params=new URLSearchParams(Object.entries(q).filter((entry):entry is [string,string]=>typeof entry[1]==='string'));
  const pageUrl=(p:number)=>{const next=new URLSearchParams(params);next.set('page',String(p));return `/admin/photos?${next}`;};
  return <main><div className="page-heading"><h1>Photos</h1><Link href={q.hotel?`/admin/photos/import?hotel=${q.hotel}`:'/admin/photos/import'}>Import Lightroom JPEGs</Link></div>
    {q.deleted==='1'&&<p role="status" className="success">Photo and its five R2 objects deleted.</p>}
    <PhotoManager key={params.toString()} photos={data as ManagerPhoto[]} countries={countries} cities={cities} hotels={hotels} query={q} total={count??0}/>
    <nav className="pagination" aria-label="Photo pages">{page>1&&<Link href={pageUrl(page-1)}>Previous</Link>}<span>Page {page}</span>{(count??0)>page*size&&<Link href={pageUrl(page+1)}>Next</Link>}</nav>
  </main>;
}
