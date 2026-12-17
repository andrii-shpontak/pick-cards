import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import { useT } from '../i18n';
import dialog from './ConfirmDialog.module.css';
import styles from './ImportPreviewDialog.module.css';

interface ImportPreviewDialogProps {
  title: string;
  text?: string;
  addLabel: string;
  canImport: boolean;
  onMerge: () => void;
  onReplace?: () => void;
  onCancel: () => void;
}

export function ImportPreviewDialog({
  title,
  text,
  addLabel,
  canImport,
  onMerge,
  onReplace,
  onCancel,
}: ImportPreviewDialogProps) {
  const t = useT();
  const titleId = useId();
  const firstRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement;
    firstRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onCancel();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = rootRef.current?.querySelectorAll<HTMLElement>('button');
    if (!focusable || focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  return (
    <div className={dialog.backdrop} onKeyDown={handleKeyDown}>
      <div
        ref={rootRef}
        className={dialog.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h2 id={titleId} className={dialog.title}>
          {title}
        </h2>
        {text && <p className={dialog.text}>{text}</p>}
        <div className={text ? styles.actions : `${styles.actions} ${styles.actionsNoText}`}>
          {canImport && (
            <>
              <button ref={firstRef} type="button" className={dialog.confirm} onClick={onMerge}>
                {addLabel}
              </button>
              {onReplace && (
                <button type="button" className={dialog.cancel} onClick={onReplace}>
                  {t.backup.replace}
                </button>
              )}
            </>
          )}
          <button
            ref={canImport ? undefined : firstRef}
            type="button"
            className={dialog.cancel}
            onClick={onCancel}
          >
            {t.backup.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}
