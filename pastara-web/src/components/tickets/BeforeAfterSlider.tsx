import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, MoveHorizontal } from 'lucide-react';
import type { ReportPhoto } from '@/types/pastara';
import { cn } from '@/lib/cn';

interface BeforeAfterSliderProps {
  photos: ReportPhoto[];
  currentCycle: number;
  geotagToleranceMeters: number;
  defaultPosition?: number;
  minimal?: boolean;
}

/**
 * Accessible interactive Before-After Slider (FR-028, NFR-013, D-01):
 * - Native <input type="range"> overlay supports mouse, touch (pan-y preserved), and Left/Right arrow keys
 * - Smooth fade-out of corner labels near slider extremes so labels never clip mid-word
 */
export function BeforeAfterSlider({
  photos,
  currentCycle,
  geotagToleranceMeters,
  defaultPosition = 50,
  minimal = false,
}: BeforeAfterSliderProps) {
  const [sliderPos, setSliderPos] = useState(defaultPosition);
  const [selectedCycle, setSelectedCycle] = useState(currentCycle);
  const [pairIndex, setPairIndex] = useState(0);

  const beforePhotos = useMemo(() => photos.filter((p) => p.type === 'BEFORE'), [photos]);
  const afterCycles = useMemo(() => {
    const cycles = Array.from(
      new Set(photos.filter((p) => p.type === 'AFTER').map((p) => p.cycle)),
    ).sort((a, b) => b - a);
    return cycles;
  }, [photos]);

  const activeCycle = afterCycles.includes(selectedCycle) ? selectedCycle : afterCycles[0];
  const afterPhotos = useMemo(
    () => photos.filter((p) => p.type === 'AFTER' && p.cycle === activeCycle),
    [photos, activeCycle],
  );

  const before = beforePhotos[Math.min(pairIndex, Math.max(0, beforePhotos.length - 1))];
  const after = afterPhotos[Math.min(pairIndex, Math.max(0, afterPhotos.length - 1))];
  const pairCount = Math.max(beforePhotos.length, afterPhotos.length);

  if (!before) return null;

  if (!after) {
    return (
      <div className="space-y-2.5">
        <div className="relative aspect-[16/10] w-full overflow-clip rounded-xl border border-[#DDE5EE] bg-[#0D2236]">
          <img
            src={before.url}
            alt="Foto kondisi awal laporan warga"
            className="block h-full w-full object-cover"
          />
          <span className="absolute top-3 left-3 rounded-md bg-[#112B44]/88 px-3 py-1 text-xs font-semibold text-white backdrop-blur-xs">
            Foto Kondisi Awal (Sebelum)
          </span>
        </div>
        {beforePhotos.length > 1 && (
          <div className="flex gap-2">
            {beforePhotos.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPairIndex(idx)}
                className={cn(
                  'h-14 w-20 overflow-clip rounded-lg border-2 cursor-pointer p-0',
                  pairIndex === idx ? 'border-[#112B44]' : 'border-[#DDE5EE]',
                )}
              >
                <img src={p.url} alt={`Foto awal ${idx + 1}`} className="block h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {!minimal && afterCycles.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-[#425466]">Siklus pengerjaan:</span>
          {afterCycles.map((cycle) => (
            <button
              key={cycle}
              type="button"
              onClick={() => {
                setSelectedCycle(cycle);
                setPairIndex(0);
              }}
              className={cn(
                'min-h-[38px] rounded-lg px-3 text-xs font-semibold cursor-pointer border',
                activeCycle === cycle
                  ? 'border-[#112B44] bg-[#112B44] text-white'
                  : 'border-[#DDE5EE] bg-white text-[#425466] hover:text-[#112B44]',
              )}
            >
              Siklus #{cycle} {cycle === currentCycle ? '(Terbaru)' : ''}
            </button>
          ))}
        </div>
      )}

      {/* Interactive Comparison Stage */}
      <div className="relative aspect-[16/10] w-full overflow-clip rounded-xl border border-[#DDE5EE] bg-[#0D2236] select-none">
        <img
          src={after.url}
          alt="Foto kondisi sesudah perbaikan oleh petugas"
          className={cn(
            'absolute inset-0 block h-full w-full object-cover',
            after.isSimulatedAfterLight && 'pju-after-photo',
          )}
        />
        <span
          className={cn(
            'pointer-events-none absolute top-3 right-3 rounded-md bg-[#077A57]/92 px-3 py-1 text-xs font-bold tracking-wide text-white shadow-sm transition-opacity duration-150',
            sliderPos > 74 ? 'opacity-0' : 'opacity-100',
          )}
        >
          Sesudah Perbaikan
        </span>

        <div
          style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
          className="pointer-events-none absolute inset-0"
        >
          <img
            src={before.url}
            alt="Foto kondisi sebelum perbaikan dari pelapor"
            className="block h-full w-full object-cover"
          />
        </div>
        <span
          className={cn(
            'pointer-events-none absolute top-3 left-3 rounded-md bg-[#112B44]/90 px-3 py-1 text-xs font-bold tracking-wide text-white shadow-sm transition-opacity duration-100',
            sliderPos < 28 ? 'opacity-0' : 'opacity-100',
          )}
        >
          Sebelum
        </span>

        {/* Hairline Divider & Tactile Handle */}
        <div
          style={{ left: `${sliderPos}%` }}
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_10px_rgba(17,43,68,0.5)]"
          aria-hidden="true"
        >
          <div className="absolute top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#0D986E] bg-white text-[#112B44] shadow-lg">
            <MoveHorizontal className="h-5 w-5" strokeWidth={2.2} />
          </div>
        </div>

        <input
          type="range"
          min={4}
          max={96}
          value={sliderPos}
          onChange={(e) => setSliderPos(Number(e.target.value))}
          aria-label="Geser untuk membandingkan foto sebelum dan sesudah perbaikan"
          className="ba-range absolute inset-0 m-0 h-full w-full opacity-0"
        />
      </div>

      {/* Geotag metadata & multi-photo pair switcher */}
      {!minimal && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
          {after.geotagWarning ? (
            <div className="inline-flex items-center gap-1.5 font-semibold text-[#991B1B]">
              <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>
                Peringatan lokasi:{' '}
                {after.distanceMeters != null
                  ? `jarak foto ${after.distanceMeters} m dari titik laporan (toleransi ${geotagToleranceMeters} m)`
                  : 'foto tidak memiliki data lokasi atau waktu pengambilan janggal'}
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 font-semibold text-[#077A57]">
              <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>
                Lokasi foto tervalidasi
                {after.distanceMeters != null ? ` (${after.distanceMeters} m dari titik laporan)` : ''}
              </span>
            </div>
          )}

          {pairCount > 1 && (
            <div className="flex items-center gap-1.5">
              {Array.from({ length: pairCount }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPairIndex(idx)}
                  className={cn(
                    'min-h-[36px] min-w-[36px] rounded-md border text-xs font-mono font-semibold cursor-pointer',
                    pairIndex === idx
                      ? 'border-[#112B44] bg-[#112B44] text-white'
                      : 'border-[#DDE5EE] bg-white text-[#425466]',
                  )}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
