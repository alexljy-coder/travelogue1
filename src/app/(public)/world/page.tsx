import type {Metadata} from 'next';
import Link from 'next/link';
import {createPublicClient} from '@/lib/supabase/public';
import {queryWorldIndex} from '@/lib/data/public-world';
import {pageNumber} from '@/lib/data/public-places';
import {queryWorldMap} from '@/lib/data/public-map';
import {WorldMapPanel} from '@/components/public/world-map-panel';
import {CityCover} from '@/components/public/city-cover';
export const metadata:Metadata={title:'World · Found Along',description:'Photography collections by city.',alternates:{canonical:'https://foundalong.com/world'}};
export default async function WorldPage({searchParams}:{searchParams:Promise<{page?:string;view?:string}>}){
 const query=await searchParams;const page=pageNumber(query.page);const grid=query.view==='grid';
 if(!grid){
  const result=await(async()=>{try{return await queryWorldMap(createPublicClient());}catch(error){console.error('World map unavailable',error);return null;}})();
  return <main id="archive-content" className="archive-main"><div className="archive-page-heading"><h1>World</h1><nav className="archive-views" aria-label="World view"><Link href="/world?view=map" prefetch={false} aria-current="page">Map</Link><Link href="/world?view=grid" prefetch={false}>Grid</Link></nav></div>{result?<WorldMapPanel initial={result}/>:<div className="world-map-fallback"><p>World map destinations are temporarily unavailable. Please try again.</p><Link href="/world?view=grid" prefetch={false}>Explore cities in Grid view</Link></div>}</main>;
 }
 const result=await(async()=>{try{return {...await queryWorldIndex(createPublicClient(),page),unavailable:false};}
 catch(error){console.error('World collections unavailable',error);return {cities:[],hasNext:false,unavailable:true};}})();
 return <main id="archive-content" className="archive-main">
 <div className="archive-page-heading"><h1>World</h1><nav className="archive-views" aria-label="World view"><Link href="/world?view=map" prefetch={false}>Map</Link><Link href="/world?view=grid" prefetch={false} aria-current="page">Grid</Link></nav></div>
 {result.cities.length?<div className="world-grid">{result.cities.map((city,index)=><article className="journey-summary" key={city.id}>
 <Link className="city-directory-card" href={`/world/${city.countryCode.toLowerCase()}/${city.slug}`} prefetch={false}>
 <CityCover key={city.covers.map(photo=>photo.id).join(',')} covers={city.covers} position={index}/>
 <h2>Found Along {city.name}</h2><p>{city.country}</p>
 </Link></article>)}</div>:<div className="archive-empty"><p>{result.unavailable?'World collections are temporarily unavailable. Please try again later.':page>1?'No more cities on this page.':'No published World collections yet.'}</p></div>}
 {!result.unavailable&&(page>1||result.hasNext)&&<nav className="archive-pagination" aria-label="World collection pages">{page>1&&<Link href={`/world?view=grid&page=${page-1}`}>Previous page</Link>}{result.hasNext&&<Link href={`/world?view=grid&page=${page+1}`}>Next page</Link>}</nav>}
 </main>;
}
