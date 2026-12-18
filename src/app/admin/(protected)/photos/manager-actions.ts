'use server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth/require-admin';
import { managerRequest, updateManagedPhoto, type ManagerResult } from '@/lib/photos/manager';
import { runPhotoQueue } from '@/lib/photos/queue';

export async function updatePhotos(input:unknown):Promise<ManagerResult[]> {
  const {client}=await requireAdmin();
  const {ids,patch}=managerRequest.parse(input);
  const results:ManagerResult[]=[];
  await runPhotoQueue(ids,async id=>{results.push(await updateManagedPhoto(client,id,patch));});
  revalidatePath('/admin/photos');
  for(const id of ids)revalidatePath(`/admin/photos/${id}`);
  return results;
}
