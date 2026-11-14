import type { Metadata } from 'next';
import Link from 'next/link';
import { cityUrl, queryCityIndex } from '@/lib/data/public-cities';
import { pageNumber } from '@/lib/data/public-places';
import { createPublicClient } from '@/lib/supabase/public';
import { Photograph } from '@/components/public/photograph';
export const metadata: Metadata = { title: 'Photos · Found Along', description: 'Photography collections by city.' };
export default async function PhotosPage({searchParams}:{searchParams:Promise<{page?:string}>}) {
  const page=pageNumber((await searchParams).page);
  const {cities,hasNext,unavailable}=await (async()=>{
    try { return {...await queryCityIndex(createPublicClient(),page),unavailable:false}; }
    catch(error) {
      console.error('City index query failed',error);
      return {cities:[],hasNext:false,unavailable:true};
    }
  })();
  return <main id="archive-content" className="archive-main">
    <div className="archive-page-heading"><h1>Photos</h1></div>
    {cities.length ? <div className="journey-index">{cities.map(city=><article className="journey-summary" key={city.city_id}>
      <Link href={cityUrl(city)} prefetch={false}><Photograph photo={city.cover} sizes="(max-width: 740px) calc(100vw - 32px), calc((min(100vw, 1440px) - 112px) / 2)" /></Link>
      <h2><Link href={cityUrl(city)} prefetch={false}>{city.city_name}</Link></h2><p>{city.country_name}</p>
    </article>)}</div> : <div className="archive-empty"><p>{unavailable?'City collections are temporarily unavailable. Please try again later.':page===1?'No published city collections yet.':'No more city collections on this page.'}</p></div>}
    {!unavailable&&(page>1||hasNext)&&<nav className="archive-pagination" aria-label="City collection pages">{page>1&&<Link href={`/photos?page=${page-1}`}>Previous page</Link>}{hasNext&&<Link href={`/photos?page=${page+1}`}>Next page</Link>}</nav>}
  </main>;
}
