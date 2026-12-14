import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  allowLightDismiss?: boolean;
}

/**
 * Native <dialog> modal following Modern Web Guidance (`dialog`):
 * - Uses showModal(), omits redundant role="dialog"/aria-modal
 * - Sets closedby="any" with bounding-rect pointerdown/pointerup fallback
 * - Resets returnValue on close
 */
export function ModalDialog({
  open,
  onClose,
  title,
  description,
  children,
  className,
  allowLightDismiss = true,
}: ModalDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      window.dispatchEvent(new CustomEvent('pastara:modal-opened'));
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    // Progressive enhancement light-dismiss fallback when closedby is unsupported
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onPointerDown = (e: PointerEvent) => {
      if (allowLightDismiss && !('closedBy' in HTMLDialogElement.prototype)) {
        pressedOutside = isOutside(e);
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      if (allowLightDismiss && !('closedBy' in HTMLDialogElement.prototype)) {
        if (pressedOutside && isOutside(e)) dialog.close();
      }
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [allowLightDismiss, onClose]);

  const closedByProp = allowLightDismiss ? { closedby: 'any' } : { closedby: 'closerequest' };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={cn('pastara-dialog', className)}
      {...(closedByProp as Record<string, string>)}
    >
      <div className="divide-y divide-[#E2E8F0]">
        <div className="flex items-start justify-between gap-4 px-6 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="m-0 text-[16px] font-bold tracking-tight text-[#112B44] leading-snug">
              {title}
            </h2>
            {description && (
              <p className="mt-1 mb-0 text-[13px] text-[#64748B] leading-relaxed">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="Tutup dialog"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-[#64748B] transition-colors hover:border-[#E2E8F0] hover:bg-[#F8FAFC] hover:text-[#112B44] cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </dialog>
  );
}
