import Link from 'next/link';
import {requireAdmin} from '@/lib/auth/require-admin';
import {readAll} from '@/lib/admin/queries';
import {CityManager} from '@/components/admin/city-manager';
export const maxDuration=120;
export default async function CitiesPage({searchParams}:{searchParams:Promise<{page?:string;missing?:string}>}){
 const {client}=await requireAdmin();const query=await searchParams;
 const page=Math.max(1,Math.min(100000,Number.parseInt(query.page??'1')||1));
 let request=client.from('cities').select('*,countries(name,code)',{count:'exact'});
 if(query.missing==='1')request=request.is('latitude',null);
 const [{data,error,count},countries]=await Promise.all([
  request.order('name').order('id').range((page-1)*50,page*50-1),
  readAll((from,to)=>client.from('countries').select('*').order('name').order('id').range(from,to)),
 ]);
 if(error||!data)throw new Error('Unable to load Destinations. Check the geographical migration and try again.');
 const rows=data.map(({countries:country,...city})=>({...city,country_name:country?.name??'',country_code:country?.code??''}));
 return <main><h1>Destinations · Geography</h1><p>Representative destination points for the World Map. Coordinates remain optional and separate from private Photo GPS.</p>
 <p>{count??0} destinations · 50 per page</p><p><Link href={query.missing==='1'?'/admin/cities':'/admin/cities?missing=1'}>{query.missing==='1'?'Show all Destinations':'Show missing coordinates'}</Link></p>
 <CityManager key={`${page}:${query.missing??''}`} cities={rows} countries={countries}/>
 <nav className="pagination" aria-label="Destination pages">{page>1&&<Link href={`/admin/cities?page=${page-1}${query.missing==='1'?'&missing=1':''}`}>Previous</Link>}{(count??0)>page*50&&<Link href={`/admin/cities?page=${page+1}${query.missing==='1'?'&missing=1':''}`}>Next</Link>}</nav>
 </main>;
}
