import type { Category } from '@/types/pastara';

export interface CategoryColorMeta {
  hex: string;
  softBg: string;
  border: string;
  text: string;
  label: string;
}

const FALLBACK_PALETTE: CategoryColorMeta[] = [
  { hex: '#EA580C', softBg: '#FFF7ED', border: '#FDBA74', text: '#9A3412', label: 'Jalan & Jembatan' },
  { hex: '#D97706', softBg: '#FFFBEB', border: '#FCD34D', text: '#92400E', label: 'Lampu & Lalu Lintas' },
  { hex: '#059669', softBg: '#ECFDF5', border: '#6EE7B7', text: '#065F46', label: 'Sampah & Pohon' },
  { hex: '#0284C7', softBg: '#F0F9FF', border: '#7DD3FC', text: '#075985', label: 'Drainase & Banjir' },
  { hex: '#7C3AED', softBg: '#F5F3FF', border: '#C4B5FD', text: '#5B21B6', label: 'Fasilitas RT/RW' },
  { hex: '#E11D48', softBg: '#FFF1F2', border: '#FDA4AF', text: '#9F1239', label: 'Sekolah & Pendidikan' },
  { hex: '#B91C1C', softBg: '#FEF2F2', border: '#FCA5A5', text: '#7F1D1D', label: 'Pungli & Maladministrasi' },
];

const DEFAULT_COLOR: CategoryColorMeta = {
  hex: '#475569',
  softBg: '#F8FAFC',
  border: '#CBD5E1',
  text: '#334155',
  label: 'Lainnya',
};

/**
 * Resolves a consistent, high-contrast color per report category across both live API and mock data.
 */
export function getCategoryColor(category?: Category | null, fallbackIndex?: number): CategoryColorMeta {
  if (!category) {
    if (fallbackIndex !== undefined) {
      return FALLBACK_PALETTE[Math.abs(fallbackIndex) % FALLBACK_PALETTE.length] ?? DEFAULT_COLOR;
    }
    return DEFAULT_COLOR;
  }

  const hay = `${category.code ?? ''} ${category.shortName ?? ''} ${category.name ?? ''}`.toLowerCase();

  if (hay.includes('cat-01') || hay.includes('jalan') || hay.includes('jembatan')) {
    return FALLBACK_PALETTE[0];
  }
  if (hay.includes('cat-02') || hay.includes('lampu') || hay.includes('pju') || hay.includes('lalu lintas')) {
    return FALLBACK_PALETTE[1];
  }
  if (hay.includes('cat-03') || hay.includes('sampah') || hay.includes('pohon') || hay.includes('kebersihan')) {
    return FALLBACK_PALETTE[2];
  }
  if (hay.includes('cat-04') || hay.includes('drainase') || hay.includes('banjir') || hay.includes('saluran')) {
    return FALLBACK_PALETTE[3];
  }
  if (hay.includes('cat-05') || hay.includes('rt/rw') || hay.includes('fasilitas') || hay.includes('desa') || hay.includes('gang')) {
    return FALLBACK_PALETTE[4];
  }
  if (hay.includes('cat-06') || hay.includes('sekolah') || hay.includes('pendidikan')) {
    return FALLBACK_PALETTE[5];
  }
  if (hay.includes('cat-07') || hay.includes('pungli') || hay.includes('maladministrasi')) {
    return FALLBACK_PALETTE[6];
  }

  const numericId = Number.parseInt(String(category.id).replace(/\D+/g, ''), 10);
  if (Number.isFinite(numericId) && numericId > 0) {
    return FALLBACK_PALETTE[(numericId - 1) % FALLBACK_PALETTE.length] ?? DEFAULT_COLOR;
  }

  if (fallbackIndex !== undefined) {
    return FALLBACK_PALETTE[Math.abs(fallbackIndex) % FALLBACK_PALETTE.length] ?? DEFAULT_COLOR;
  }

  return DEFAULT_COLOR;
}
