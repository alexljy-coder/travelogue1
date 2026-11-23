'use server';

import { requireAdmin } from '@/lib/auth/require-admin';
import { uuidSchema } from '@/lib/validation/content';
import { type FormState } from '@/lib/admin/form-state';
import { savePhotoEdit, type PhotoEditState } from '@/lib/photos/edit';
import { createIngestion, PhotoWorkflowError } from '@/lib/photos/ingestion';
import { createImportRepository } from '@/lib/photos/repository';
import { createR2Storage } from '@/lib/r2/storage';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export async function savePhoto(id: string, _previous: PhotoEditState, form: FormData): Promise<PhotoEditState> {
  const { client } = await requireAdmin();
  const result = await savePhotoEdit(client,id,form);
  if (result.savedPhoto) {
    revalidatePath(`/admin/photos/${id}`);
    revalidatePath('/admin/photos');
  }
  return result;
}

export async function deletePhoto(id: string, _previous: FormState, form: FormData): Promise<FormState> {
  const { client } = await requireAdmin();
  if (!uuidSchema.safeParse(id).success) return { error: 'Invalid Photo identifier.' };
  if (form.get('confirm') !== 'yes') return { error: 'Confirm deletion before continuing.' };
  try { await createIngestion(createImportRepository(client), createR2Storage()).delete(id); } catch (error) {
    revalidatePath('/admin/photos', 'layout');
    return { error: error instanceof PhotoWorkflowError ? error.message : 'Deletion could not start. Check R2 setup; no success has been confirmed.' };
  }
  revalidatePath('/admin/photos', 'layout'); revalidatePath('/admin/trips', 'layout'); revalidatePath('/admin/locations', 'layout');
  redirect('/admin/photos?deleted=1');
}
