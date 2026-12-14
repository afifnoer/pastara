import { useState } from 'react';
import { Camera } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface ReportCardImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  imgClassName?: string;
  compact?: boolean;
  loading?: 'lazy' | 'eager';
}

export function ReportCardImage({
  src,
  alt,
  className,
  imgClassName,
  compact = false,
  loading = 'lazy',
}: ReportCardImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const normalizedSrc = src?.trim() || null;
  const showImage = Boolean(normalizedSrc && failedSrc !== normalizedSrc);

  return (
    <div className={cn('relative shrink-0 overflow-hidden bg-[#EBF1F6]', className)}>
      {showImage ? (
        <img
          src={normalizedSrc!}
          alt={alt}
          loading={loading}
          onError={() => setFailedSrc(normalizedSrc)}
          className={cn(
            'absolute inset-0 block h-full w-full object-cover object-center',
            imgClassName,
          )}
        />
      ) : (
        <div
          role="img"
          aria-label={alt ? `${alt} (foto belum tersedia)` : 'Foto belum tersedia'}
          className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-3 text-center text-[#64748B]"
        >
          <Camera
            className={compact ? 'h-5 w-5 text-[#94A3B8]' : 'h-7 w-7 text-[#94A3B8]'}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          {!compact && (
            <span className="text-xs font-semibold text-[#64748B]">Foto belum tersedia</span>
          )}
        </div>
      )}
    </div>
  );
}
