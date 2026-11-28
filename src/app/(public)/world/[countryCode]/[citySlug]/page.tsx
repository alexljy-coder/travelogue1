import type { Metadata } from 'next';
import Link from 'next/link';
import { cache } from 'react';
import { notFound, permanentRedirect } from 'next/navigation';
import { cityUrl, queryCityGallery } from '@/lib/data/public-cities';
import { pageNumber, validSlug } from '@/lib/data/public-places';
import { createPublicClient } from '@/lib/supabase/public';
import { JourneyOpening } from '@/components/public/journey';
import { PhotoGrid } from '@/components/public/photograph';

// Country code and country-scoped City slug identify the gallery.
type Params = {countryCode:string;citySlug:string};
const load=cache(async(code:string,slug:string,page:number)=>/^[a-z]{2}$/i.test(code)&&validSlug(slug)?queryCityGallery(createPublicClient(),code,slug,page):null);
type Props={params:Promise<Params>;searchParams:Promise<{page?:string}>};
export async function generateMetadata({params,searchParams}:Props):Promise<Metadata>{
  const {countryCode,citySlug}=await params;
  const result=await load(countryCode,citySlug,pageNumber((await searchParams).page));
  if(!result) notFound();
  return {title:`Found Along ${result.city.city_name}`, alternates:{canonical:new URL(cityUrl(result.city),'https://foundalong.com').href}};
}
export default async function CityPage({params,searchParams}:Props){
  const {countryCode,citySlug}=await params;
  const page=pageNumber((await searchParams).page);
  const result=await load(countryCode,citySlug,page);
  if(!result) notFound();
  const {city,hero,photos,hasNext}=result;
  const path=cityUrl(city);
  if(countryCode!==city.country_code.toLowerCase()) permanentRedirect(page===1?path:`${path}?page=${page}`);
  return <main id="archive-content" className="archive-main journey-detail">
    <Link className="archive-back" href="/world">← World</Link>
    <header className="journey-heading"><h1>Found Along {city.city_name}</h1><p className="journey-geography">{city.country_name}</p></header>
    <JourneyOpening photo={hero}/>
    {photos.length>0&&<section className="journey-section"><h2>Photography</h2><PhotoGrid photos={photos}/></section>}
    {(page>1||hasNext)&&<nav className="archive-pagination" aria-label="City gallery pages">{page>1&&<Link href={`${path}?page=${page-1}`}>Previous page</Link>}{hasNext&&<Link href={`${path}?page=${page+1}`}>Next page</Link>}</nav>}
  </main>;
}
