const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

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
