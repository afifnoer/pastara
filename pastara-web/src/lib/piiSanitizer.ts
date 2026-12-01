/**
 * Automatically censors 16-digit Indonesian NIK and phone numbers (08, +628, 628, 10–14 digits)
 * before storing or displaying reports (FR-013, BR-027).
 */
export function sanitizePublicText(raw: string): string {
  // Censor 16-digit consecutive NIK numbers (not part of a longer digit string)
  let out = raw.replace(/(?<!\d)\d{16}(?!\d)/g, '[NIK DISENSOR]');

  // Censor Indonesian mobile phone patterns: +628..., 628..., 08... (allowing optional spaces or hyphens)
  out = out.replace(
    /(?<!\d)(?:\+62|62|0)8(?:[\s-]?\d){8,12}(?!\d)/g,
    '[NO. HP DISENSOR]',
  );

  return out;
}

/**
 * Masks citizen names for public ticket views (e.g., "Budi Santoso" -> "B***i S.") per FR-006 & BR-039.
 */
export function maskCitizenName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Warga';
  const first = parts[0];
  const maskedFirst =
    first.length <= 2
      ? `${first[0]}***`
      : `${first[0]}***${first[first.length - 1]}`;
  if (parts.length === 1) return maskedFirst;
  const lastInitial = parts[parts.length - 1][0];
  return `${maskedFirst} ${lastInitial}.`;
}

/**
 * Masks Indonesian phone numbers for profile display (e.g., 0812****789) per SR-020.
 */
export function maskPhoneNumber(phone?: string): string {
  if (!phone) return 'Belum diisi';
  const digits = phone.replace(/\s+/g, '');
  if (digits.length < 7) return '****';
  return `${digits.slice(0, 4)}****${digits.slice(-3)}`;
}
