import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, MoveHorizontal } from 'lucide-react';
import type { ReportPhoto } from '@/types/pastara';
import { cn } from '@/lib/cn';

interface BeforeAfterSliderProps {
  photos: ReportPhoto[];
  currentCycle: number;
  geotagToleranceMeters: number;
  defaultPosition?: number;
  priority?: boolean;
  minimal?: boolean;
}

export function BeforeAfterSlider({
  photos,
  currentCycle,
  geotagToleranceMeters,
  defaultPosition = 50,
  priority = false,
  minimal = false,
}: BeforeAfterSliderProps) {
  const [sliderPos, setSliderPos] = useState(defaultPosition);
  const [selectedCycle, setSelectedCycle] = useState(currentCycle);
  const [pairIndex, setPairIndex] = useState(0);

  const beforePhotos = useMemo(() => photos.filter((p) => p.type === 'BEFORE'), [photos]);
  const afterCycles = useMemo(() => {
    return Array.from(new Set(photos.filter((p) => p.type === 'AFTER').map((p) => p.cycle))).sort(
      (a, b) => b - a,
    );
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
      <div className="space-y-3">
        <div className="relative aspect-[16/10] w-full shrink-0 overflow-clip rounded-xl border border-[#DCE3EC] bg-[#112B44]">
          <img
            src={before.url}
            alt="Foto kondisi awal laporan warga"
            width={800}
            height={500}
            fetchPriority={priority ? 'high' : undefined}
            loading={priority ? 'eager' : 'lazy'}
            className="absolute inset-0 block h-full w-full object-cover object-center"
          />
          <span className="absolute top-3 left-3 rounded bg-[#112B44] px-3 py-1 text-[13px] font-semibold text-white">
            Kondisi Awal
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
                  'h-14 w-20 overflow-clip rounded-lg border-2 p-0',
                  pairIndex === idx ? 'border-[#112B44]' : 'border-[#DCE3EC]',
                )}
              >
                <img
                  src={p.url}
                  alt={`Foto awal ${idx + 1}`}
                  width={80}
                  height={56}
                  className="block h-full w-full object-cover"
                />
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
        <div className="flex flex-wrap items-center gap-2 text-[14px]">
          <span className="font-semibold text-[#425466]">Tahap perbaikan:</span>
          {afterCycles.map((cyc) => (
            <button
              key={cyc}
              type="button"
              onClick={() => setSelectedCycle(cyc)}
              className={cn(
                'min-h-[40px] rounded-lg border px-3 text-[13px] font-semibold',
                activeCycle === cyc
                  ? 'border-[#112B44] bg-[#112B44] text-white'
                  : 'border-[#7B8FA6] bg-white text-[#112B44] hover:bg-[#F4F7FA]',
              )}
            >
              Tahap {cyc}
            </button>
          ))}
        </div>
      )}

      <div className="relative aspect-[16/10] w-full shrink-0 overflow-clip rounded-xl border border-[#DCE3EC] bg-[#112B44] select-none">
        <img
          src={after.url}
          alt="Foto kondisi sesudah perbaikan"
          width={800}
          height={500}
          fetchPriority={priority ? 'high' : undefined}
          loading={priority ? 'eager' : 'lazy'}
          className={cn(
            'absolute inset-0 block h-full w-full object-cover object-center',
            after.isSimulatedAfterLight && 'pju-after-photo',
          )}
        />

        <div
          className="absolute inset-0 overflow-clip"
          style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
        >
          <img
            src={before.url}
            alt="Foto kondisi sebelum perbaikan"
            width={800}
            height={500}
            fetchPriority={priority ? 'high' : undefined}
            loading={priority ? 'eager' : 'lazy'}
            className="absolute inset-0 block h-full w-full object-cover object-center"
          />
        </div>

        <span
          className="pointer-events-none absolute top-3 left-3 rounded bg-[#112B44] px-3 py-1 text-[13px] font-semibold text-white transition-opacity"
          style={{ opacity: sliderPos < 18 ? 0 : 1 }}
        >
          Sebelum
        </span>
        <span
          className="pointer-events-none absolute top-3 right-3 rounded bg-[#077A57] px-3 py-1 text-[13px] font-semibold text-white transition-opacity"
          style={{ opacity: sliderPos > 82 ? 0 : 1 }}
        >
          Sesudah
        </span>

        <div
          className="pointer-events-none absolute inset-y-0 z-10 w-[2px] bg-white"
          style={{ left: `${sliderPos}%` }}
          aria-hidden="true"
        >
          <div className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#112B44] bg-white text-[#112B44] shadow-md">
            <MoveHorizontal className="h-4 w-4" strokeWidth={2.2} />
          </div>
        </div>

        <input
          type="range"
          min={0}
          max={100}
          value={sliderPos}
          onChange={(e) => setSliderPos(Number(e.target.value))}
          aria-label="Geser untuk membandingkan foto sebelum dan sesudah perbaikan"
          className="absolute inset-0 z-20 m-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>

      {!minimal && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
          {after.geotagWarning ? (
            <div className="inline-flex items-center gap-2 font-semibold text-[#92400E]">
              <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>
                Peringatan lokasi: jarak foto {after.distanceMeters ?? 'tidak diketahui'} m (batas{' '}
                {geotagToleranceMeters} m).
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 font-semibold text-[#065F46]">
              <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>
                Lokasi foto sesuai titik laporan ({after.distanceMeters ?? 0} m dari lokasi).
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
                    'min-h-[38px] rounded-md border px-2.5 text-[13px] font-semibold',
                    pairIndex === idx
                      ? 'border-[#112B44] bg-[#112B44] text-white'
                      : 'border-[#7B8FA6] bg-white text-[#112B44]',
                  )}
                >
                  Foto {idx + 1}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
