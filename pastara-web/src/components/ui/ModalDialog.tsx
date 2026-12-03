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
      <div className="p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 id={titleId} className="text-[15px] font-bold text-[#112B44] leading-snug">
              {title}
            </h1>
            {description && <p className="mt-1 text-xs text-[#64748B] leading-relaxed">{description}</p>}
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="Tutup dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#112B44] cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
        <div>{children}</div>
      </div>
    </dialog>
  );
}
