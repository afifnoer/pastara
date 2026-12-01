import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';

interface CountUpNumberProps {
  value: number | null | undefined;
  suffix?: string;
  durationMs?: number;
  className?: string;
}

/**
 * Smooth viewport-triggered count-up number respecting prefers-reduced-motion.
 */
export function CountUpNumber({
  value,
  suffix = '',
  durationMs = 680,
  className,
}: CountUpNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reducedMotion = useReducedMotion();
  const [display, setDisplay] = useState<number>(value ?? 0);

  useEffect(() => {
    if (value == null) return;
    if (reducedMotion || !inView) {
      setDisplay(value);
      return;
    }

    let frameId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, inView, reducedMotion, durationMs]);

  return (
    <span ref={ref} className={className}>
      {value == null ? '—' : `${display}${suffix}`}
    </span>
  );
}
