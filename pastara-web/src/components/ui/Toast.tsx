import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

type ToastTone = 'info' | 'success' | 'error';

interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const hasItemsRef = useRef(false);
  const supportsPopover =
    typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype;

  const promoteToastPopover = useCallback((shouldOpen: boolean) => {
    const el = containerRef.current;
    if (!el || typeof el.showPopover !== 'function') return;

    try {
      if (shouldOpen) {
        if (el.matches(':popover-open')) {
          el.hidePopover();
        }
        el.showPopover();
      } else if (el.matches(':popover-open')) {
        el.hidePopover();
      }
    } catch {
      // Fallback safely to fixed z-50 positioning if browser rejects popover transition
    }
  }, []);

  useEffect(() => {
    const hasItems = items.length > 0;
    hasItemsRef.current = hasItems;
    promoteToastPopover(hasItems);
  }, [items, promoteToastPopover]);

  useEffect(() => {
    const onModalOpened = () => {
      if (hasItemsRef.current) {
        promoteToastPopover(true);
      }
    };
    window.addEventListener('pastara:modal-opened', onModalOpened);
    return () => window.removeEventListener('pastara:modal-opened', onModalOpened);
  }, [promoteToastPopover]);

  const notify = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setItems((prev) => [...prev.slice(-2), { id, tone, message }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const dismiss = (id: number) => setItems((prev) => prev.filter((i) => i.id !== id));

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        ref={containerRef}
        {...(supportsPopover ? { popover: 'manual' } : {})}
        aria-live="polite"
        aria-atomic="true"
        className="pastara-toast-layer"
      >
        <div className="flex flex-col gap-2">
          {items.map((item) => (
            <div
              key={item.id}
              role="status"
              className="pointer-events-auto flex items-start gap-2.5 rounded-lg border border-white/15 bg-[#112B44] px-3.5 py-3 text-xs text-white shadow-lg"
            >
              {item.tone === 'success' && (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" strokeWidth={1.75} />
              )}
              {item.tone === 'error' && (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA5A5]" strokeWidth={1.75} />
              )}
              {item.tone === 'info' && (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#93C5FD]" strokeWidth={1.75} />
              )}
              <p className="flex-1 leading-relaxed">{item.message}</p>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Tutup pemberitahuan"
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
