import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  maxWidthClass?: string;
  lightDismiss?: boolean;
  preventClose?: boolean;
  children: ReactNode;
}

/**
 * Native <dialog> modal wrapper following Modern Web Guidance:
 * - Uses showModal() for built-in top layer, focus management, inert background, and Esc handling.
 * - Uses closedby="any" with progressive pointerdown/pointerup backdrop fallback.
 */
export function ModalDialog({
  isOpen,
  onClose,
  title,
  description,
  maxWidthClass = 'max-w-md',
  lightDismiss = true,
  preventClose = false,
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = `dialog-title-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const resolvedMaxWidthClass = maxWidthClass.replace(/\bw-full\b/g, '').trim();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      if (preventClose) return;
      dialog.returnValue = '';
      onClose();
    };

    const handleCancel = (e: Event) => {
      if (preventClose) {
        e.preventDefault();
      }
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('cancel', handleCancel);

    // Progressive light-dismiss fallback for browsers without closedBy
    let cleanupBackdrop: (() => void) | undefined;
    if (lightDismiss && !preventClose && !('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupBackdrop = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('cancel', handleCancel);
      cleanupBackdrop?.();
    };
  }, [onClose, lightDismiss, preventClose]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={`sekh-dialog ${resolvedMaxWidthClass}`}
      {...(lightDismiss && !preventClose ? ({ closedby: 'any' } as Record<string, string>) : {})}
    >
      <div className="flex flex-col max-h-[calc(100dvh-2rem)]">
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-border">
          <div className="min-w-0">
            <h1
              id={titleId}
              className="font-heading text-[17px] font-semibold tracking-[-0.015em] text-foreground leading-snug"
            >
              {title}
            </h1>
            {description && (
              <p className="text-[13px] text-foreground-muted mt-0.5 leading-relaxed">
                {description}
              </p>
            )}
          </div>
          {!preventClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="p-1.5 -mr-1 rounded-md text-foreground-muted hover:text-foreground hover:bg-surface-elevated transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </dialog>
  );
}
