import type { PhotoUploadItem } from '@/types/pastara';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_DOCUMENT_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

/**
 * Validate 1..3 photo files and return original binary File objects paired with preview URLs
 * for multipart/form-data submission (pastara-api) and client-side preview.
 */
export async function validatePhotoFiles(
  files: FileList | File[],
  existingCount = 0,
): Promise<{ items: PhotoUploadItem[]; error?: string }> {
  const list = Array.from(files);
  if (existingCount + list.length > 3) {
    return { items: [], error: 'Maksimal 3 foto per unggahan.' };
  }

  const items: PhotoUploadItem[] = [];
  for (const file of list) {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      return {
        items: [],
        error: `Format "${file.name}" tidak didukung. Gunakan JPG, PNG, atau WEBP.`,
      };
    }
    if (file.size > MAX_SIZE_BYTES) {
      return { items: [], error: `Ukuran "${file.name}" melebihi batas 5 MB.` };
    }

    const previewUrl =
      typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(file)
        : await fileToDataUrl(file);

    items.push({ file, previewUrl });
  }

  return { items };
}

/**
 * Validate an APBD document proof or milestone attachment (PDF, JPG, PNG; max 5 MB).
 */
export function validateDocumentFile(file: File | null | undefined): {
  file?: File;
  error?: string;
} {
  if (!file) {
    return {};
  }
  if (!ALLOWED_DOCUMENT_TYPES.has(file.type)) {
    return {
      error: `Format "${file.name}" tidak didukung. Gunakan PDF, JPG, atau PNG.`,
    };
  }
  if (file.size > MAX_SIZE_BYTES) {
    return {
      error: `Ukuran "${file.name}" melebihi batas 5 MB.`,
    };
  }
  return { file };
}

/**
 * Legacy helper retained for mock mode & existing tests (converts images to data URLs).
 */
export async function readValidatedPhotos(
  files: FileList | File[],
  existingCount = 0,
): Promise<{ urls: string[]; error?: string }> {
  const list = Array.from(files);
  if (existingCount + list.length > 3) {
    return { urls: [], error: 'Maksimal 3 foto per unggahan.' };
  }

  const urls: string[] = [];
  for (const file of list) {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      return { urls: [], error: `Format "${file.name}" tidak didukung. Gunakan JPG, PNG, atau WEBP.` };
    }
    if (file.size > MAX_SIZE_BYTES) {
      return { urls: [], error: `Ukuran "${file.name}" melebihi batas 5 MB.` };
    }
    const url = await fileToDataUrl(file);
    urls.push(url);
  }
  return { urls };
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}
