import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useBarcode } from '../barcode/useBarcode';
import { useT } from '../i18n';
import { QR_MAX_URL_LENGTH } from '../share/link';
import { showToast } from './toastStore';
import styles from './ShareSheet.module.css';

interface ShareSheetProps {
  title: string;
  url: string;
  shareTitle: string;
  shareText: string;
  warning?: string;
  footnote?: string;
  onClose: () => void;
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function QrImage({ url }: { url: string }) {
  const t = useT();
  const qr = useBarcode(url, 'qrcode');
  return qr.status === 'ready' ? (
    <img
      className={styles.qrImage}
      src={qr.barcode.dataUrl}
      alt={t.share.qrAlt}
      draggable={false}
    />
  ) : (
    <p className={styles.qrMessage} role={qr.status === 'error' ? 'alert' : 'status'}>
      {qr.status === 'error' ? t.barcode.renderError : t.barcode.loading}
    </p>
  );
}

export function ShareSheet({
  title,
  url,
  shareTitle,
  shareText,
  warning,
  footnote,
  onClose,
}: ShareSheetProps) {
  const t = useT();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const [manual, setManual] = useState(false);
  const qrFits = url.length <= QR_MAX_URL_LENGTH;
  const canShare = typeof navigator.share === 'function';

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previous = document.activeElement;
    closeRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onCloseRef.current();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = dialogRef.current?.querySelectorAll<HTMLElement>('button, input');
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

  async function send(): Promise<void> {
    try {
      await navigator.share({ title: shareTitle, text: shareText, url });
    } catch (error) {
      if (!isAbort(error)) setManual(true);
    }
  }

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      showToast(t.share.copied);
    } catch {
      setManual(true);
    }
  }

  return (
    <div className={styles.backdrop} onKeyDown={handleKeyDown}>
      <div
        ref={dialogRef}
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <div className={styles.qr}>
          {qrFits ? (
            <QrImage url={url} />
          ) : (
            <p className={styles.qrMessage} role="status">
              {t.share.qrTooLong}
            </p>
          )}
        </div>
        {qrFits ? <p className={styles.hint}>{t.share.qrHint}</p> : null}
        {manual ? (
          <>
            <p className={styles.hint} role="alert">
              {t.share.manualCopy}
            </p>
            <input
              className={styles.link}
              readOnly
              value={url}
              aria-label={t.share.linkLabel}
              onFocus={(event) => event.currentTarget.select()}
              autoFocus
            />
          </>
        ) : null}
        <div className={styles.actions}>
          {canShare ? (
            <button type="button" className={styles.primary} onClick={() => void send()}>
              {t.share.send}
            </button>
          ) : null}
          <button
            type="button"
            className={canShare ? styles.secondary : styles.primary}
            onClick={() => void copy()}
          >
            {t.share.copy}
          </button>
        </div>
        {warning ? <p className={styles.warning}>{warning}</p> : null}
        {footnote ? <p className={styles.footnote}>{footnote}</p> : null}
        <button ref={closeRef} type="button" className={styles.close} onClick={onClose}>
          {t.share.close}
        </button>
      </div>
    </div>
  );
}
