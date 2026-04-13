import { getMediaUrl, downloadMedia } from './whatsapp';
import { getStorageAdmin } from './supabase';

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET ?? 'reports';

/**
 * Downloads a WhatsApp media file and uploads it to Supabase Storage.
 * Returns the public URL.
 */
export async function downloadAndUploadMedia(
  mediaId: string,
  fileName: string
): Promise<{ url: string; path: string }> {
  // Step 1: Get the media URL from Meta
  const mediaUrl = await getMediaUrl(mediaId);

  // Step 2: Download the image bytes
  const buffer = await downloadMedia(mediaUrl);

  // Step 3: Upload to Supabase Storage
  const filePath = `photos/${fileName}`;
  const storage = getStorageAdmin();
  const { error } = await storage
    .from(BUCKET)
    .upload(filePath, buffer, {
      contentType: 'image/jpeg',
      upsert: true,
    });

  if (error) throw new Error(`Storage upload failed: ${error.message}`);

  // Step 4: Get public URL
  const { data: urlData } = storage.from(BUCKET).getPublicUrl(filePath);

  return { url: urlData.publicUrl, path: filePath };
}
