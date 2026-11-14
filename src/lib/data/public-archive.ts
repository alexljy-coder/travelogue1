import 'server-only';
import { cache } from 'react';
import { createPublicClient } from '@/lib/supabase/public';
import { queryHomepagePhotos, queryPhoto } from './public-photos';
export async function homepagePhotos() {
  try {
    const client = createPublicClient();
    return {photos:await queryHomepagePhotos(client),unavailable:false};
  } catch (error) {
    console.error("Homepage photography query failed", error);
    return { photos: [], unavailable: true };
  }
}
// Request-local metadata/page deduplication, never shared across visitors.
export const getPublicPhoto = cache(async (id: string) => {
  try { return await queryPhoto(createPublicClient(), id); }
  catch { throw new Error('The photograph is temporarily unavailable. Please try again later.'); }
});
