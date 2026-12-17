import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useT } from '../i18n';
import { PinPad } from './PinPad';
import styles from './ConfirmDialog.module.css';
import pinStyles from './PinDialog.module.css';

interface PinDialogProps {
  title: string;
  text: string;
  repeat?: boolean;
  busyLabel?: string;
  onSubmit: (pin: string) => Promise<string | null>;
  onCancel: () => void;
}

export function PinDialog({
  title,
  text,
  repeat = false,
  busyLabel,
  onSubmit,
  onCancel,
}: PinDialogProps) {
  const t = useT();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCancelRef = useRef(onCancel);
  const [first, setFirst] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    const previous = document.activeElement;
    dialogRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  async function handle(pin: string): Promise<string | null> {
    if (!repeat) return onSubmit(pin);
    if (first === null) {
      setFirst(pin);
      return null;
    }
    if (pin !== first) {
      setFirst(null);
      return t.pin.mismatch;
    }
    return onSubmit(pin);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Escape') {
      event.stopPropagation();
      // A running re-encryption cannot be abandoned half-way from the UI.
      if (!busyRef.current) onCancelRef.current();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled)');
    if (!focusable || focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === dialogRef.current)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  return (
    <div className={styles.backdrop} onKeyDown={handleKeyDown}>
      <div
        ref={dialogRef}
        className={`${styles.dialog} ${pinStyles.dialog}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <h2 id={titleId} className={styles.title}>
          {repeat && first !== null ? t.pin.repeatTitle : title}
        </h2>
        <p className={styles.text}>{text}</p>
        <PinPad onSubmit={handle} busyLabel={busyLabel} onBusyChange={setBusy} />
        <button
          type="button"
          className={`${styles.cancel} ${pinStyles.cancel}`}
          disabled={busy}
          onClick={onCancel}
        >
          {t.pin.cancel}
        </button>
      </div>
    </div>
  );
}
