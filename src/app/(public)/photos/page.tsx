import type { Metadata } from 'next';
import Link from 'next/link';
import { cityUrl, queryCityIndex, queryDirectoryFeatures } from '@/lib/data/public-cities';
import { pageNumber } from '@/lib/data/public-places';
import { createPublicClient } from '@/lib/supabase/public';
import { Photograph, PhotoGrid } from '@/components/public/photograph';
export const metadata: Metadata = { title: 'Photos · Found Along', description: 'Photography collections by city.' };
export default async function PhotosPage({searchParams}:{searchParams:Promise<{page?:string}>}) {
  const page=pageNumber((await searchParams).page);
  const directory=(async()=>{
    try { return {...await queryCityIndex(createPublicClient(),page),unavailable:false}; }
    catch(error) {
      console.error('City index query failed',error);
      return {cities:[],hasNext:false,unavailable:true};
    }
  })();
  const featured=page===1 ? (async()=>{
    try { return {photos:await queryDirectoryFeatures(createPublicClient()),unavailable:false}; }
    catch(error) {
      console.error('Directory featured query failed',error);
      return {photos:[],unavailable:true};
    }
  })() : {photos:[],unavailable:false};
  const [{cities,hasNext,unavailable},features]=await Promise.all([directory,featured]);
  return <main id="archive-content" className="archive-main">
    <div className="archive-page-heading"><h1>Photos</h1></div>
    {features.photos.length>0 && <section aria-label="Featured photography"><PhotoGrid photos={features.photos} priority /></section>}
    {features.unavailable && <p>Featured photographs are temporarily unavailable.</p>}
    <section className="journey-section" aria-labelledby="explore-by-city">
    <h2 id="explore-by-city">Explore by city</h2>
    {cities.length ? <div className="journey-index">{cities.map(city=><article className="journey-summary" key={city.city_id}>
      <Link className="city-directory-card" href={cityUrl(city)} prefetch={false}><Photograph photo={city.cover} sizes="(max-width: 740px) calc(100vw - 32px), calc((min(100vw, 1440px) - 112px) / 2)" />
      <h3>Found Along {city.city_name}</h3><p>{city.country_name}</p></Link>
    </article>)}</div> : <div className="archive-empty"><p>{unavailable?'City collections are temporarily unavailable. Please try again later.':page===1?'No published city collections yet.':'No more city collections on this page.'}</p></div>}
    {!unavailable&&(page>1||hasNext)&&<nav className="archive-pagination" aria-label="City collection pages">{page>1&&<Link href={`/photos?page=${page-1}`}>Previous page</Link>}{hasNext&&<Link href={`/photos?page=${page+1}`}>Next page</Link>}</nav>}
    </section>
  </main>;
}
