import {notFound,permanentRedirect} from 'next/navigation';
import {createPublicClient} from '@/lib/supabase/public';
import {queryPublicCity,cityUrl} from '@/lib/data/public-cities';
import {pageNumber,validSlug} from '@/lib/data/public-places';
export default async function LegacyCity({params,searchParams}:{params:Promise<{id:string;citySlug:string}>;searchParams:Promise<{page?:string}>}){
 const {id,citySlug}=await params;const page=pageNumber((await searchParams).page);
 if(!/^[a-z]{2}$/i.test(id)||!validSlug(citySlug))notFound();
 const city=await queryPublicCity(createPublicClient(),id,citySlug);
 if(!city)notFound();
 permanentRedirect(cityUrl(city)+(page>1?`?page=${page}`:''));
}
