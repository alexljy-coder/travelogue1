import {permanentRedirect} from 'next/navigation';
import {pageNumber} from '@/lib/data/public-places';
export default async function LegacyPhotos({searchParams}:{searchParams:Promise<{page?:string}>}){
 const page=pageNumber((await searchParams).page);
 permanentRedirect('/world'+(page>1?`?page=${page}`:''));
}
