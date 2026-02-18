import { supabase } from '../supabase';
import { Platform } from 'react-native';

const BUCKET_NAME = 'completion-proofs';

/**
 * Upload a photo to Supabase Storage
 * @param uri - Local file URI from expo-image-picker
 * @param fileName - Name for the file (will be prefixed with user ID and timestamp)
 * @param userId - User ID for organizing files
 * @returns Public URL of the uploaded file
 */
export async function uploadPhoto(uri: string, fileName: string, userId: string): Promise<{ url: string | null; error: Error | null }> {
  try {
    // Generate unique file name
    const timestamp = Date.now();
    const fileExtension = uri.split('.').pop() || 'jpg';
    const uniqueFileName = `${userId}/${timestamp}-${fileName}.${fileExtension}`;

    // For React Native, we need to convert the URI to a blob
    // Using fetch to read the file
    const response = await fetch(uri);
    const blob = await response.blob();

    // Upload to Supabase Storage
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(uniqueFileName, blob, {
        contentType: `image/${fileExtension}`,
        upsert: false,
      });

    if (error) throw error;

    // Get public URL
    const { data: urlData } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(uniqueFileName);

    return { url: urlData.publicUrl, error: null };
  } catch (error) {
    console.error('Error uploading photo:', error);
    // Fallback: return the local URI if upload fails (for development)
    console.warn('Photo upload failed, using local URI as fallback');
    return { url: uri, error: error as Error };
  }
}

/**
 * Delete a photo from Supabase Storage
 */
export async function deletePhoto(filePath: string): Promise<{ error: Error | null }> {
  try {
    // Extract file path from URL if full URL is provided
    const path = filePath.includes(BUCKET_NAME) 
      ? filePath.split(`${BUCKET_NAME}/`)[1] 
      : filePath;

    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .remove([path]);

    if (error) throw error;

    return { error: null };
  } catch (error) {
    console.error('Error deleting photo:', error);
    return { error: error as Error };
  }
}

