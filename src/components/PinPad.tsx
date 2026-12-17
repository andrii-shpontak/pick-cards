import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { fillTemplate } from '../lib/template';
import { BackspaceIcon } from './icons';
import styles from './PinPad.module.css';

export const PIN_MIN_LENGTH = 4;
export const PIN_MAX_LENGTH = 6;

interface PinPadProps {
  // Resolves to an error message to show, or null when the PIN was accepted.
  onSubmit: (pin: string) => Promise<string | null>;
  disabled?: boolean;
  status?: string | null;
  busyLabel?: string;
  onBusyChange?: (busy: boolean) => void;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function PinPad({
  onSubmit,
  disabled = false,
  status = null,
  busyLabel,
  onBusyChange,
}: PinPadProps) {
  const t = useT();
  const [digits, setDigits] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakes, setShakes] = useState(0);
  const mounted = useRef(true);
  const locked = busy || disabled;
  const canSubmit = digits.length >= PIN_MIN_LENGTH && !locked;

  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function push(digit: string): void {
    if (locked) return;
    setError(null);
    setDigits((current) => (current.length < PIN_MAX_LENGTH ? current + digit : current));
  }

  function remove(): void {
    if (locked) return;
    setError(null);
    setDigits((current) => current.slice(0, -1));
  }

  async function submit(): Promise<void> {
    if (!canSubmit) return;
    const pin = digits;
    setBusy(true);
    let message: string | null;
    try {
      message = await onSubmit(pin);
    } catch (caught) {
      console.error('PIN submit failed', caught);
      message = t.pin.failed;
    }
    if (!mounted.current) return;
    setBusy(false);
    setDigits('');
    setError(message);
    if (message) setShakes((count) => count + 1);
  }

  const latest = useRef({ push, remove, submit });
  useEffect(() => {
    latest.current = { push, remove, submit };
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^[0-9]$/.test(event.key)) latest.current.push(event.key);
      else if (event.key === 'Backspace') latest.current.remove();
      else if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement))
        void latest.current.submit();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const dotCount = Math.max(PIN_MIN_LENGTH, digits.length);

  return (
    <div className={styles.pad} aria-busy={busy}>
      <div
        key={shakes}
        className={`${styles.dots} ${shakes > 0 ? styles.shake : ''}`}
        role="img"
        aria-label={fillTemplate(t.pin.entered, { count: digits.length })}
      >
        {Array.from({ length: dotCount }, (_, index) => (
          <span key={index} className={index < digits.length ? styles.dotOn : styles.dot} />
        ))}
      </div>
      <p className={styles.message} role={error ? 'alert' : 'status'}>
        {busy ? (busyLabel ?? t.pin.checking) : (error ?? '')}
      </p>
      <p className={styles.countdown}>{status ?? ''}</p>
      <div className={styles.keys}>
        {DIGITS.map((digit) => (
          <button
            key={digit}
            type="button"
            className={styles.key}
            disabled={locked}
            onClick={() => push(digit)}
          >
            {digit}
          </button>
        ))}
        <button
          type="button"
          className={`${styles.key} ${styles.submit}`}
          disabled={!canSubmit}
          onClick={() => void submit()}
        >
          {t.pin.done}
        </button>
        <button type="button" className={styles.key} disabled={locked} onClick={() => push('0')}>
          0
        </button>
        <button
          type="button"
          className={styles.key}
          disabled={locked || digits.length === 0}
          aria-label={t.pin.delete}
          onClick={remove}
        >
          <BackspaceIcon size={26} />
        </button>
      </div>
    </div>
  );
}
