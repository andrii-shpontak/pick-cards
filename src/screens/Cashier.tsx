import { useEffect, useRef, useState } from 'react';
import { isLinear } from '../barcode/formats';
import { useBarcode } from '../barcode/useBarcode';
import { Barcode } from '../components/Barcode';
import { useT } from '../i18n';
import { groupNumber } from '../lib/number';
import type { BarcodeFormat } from '../model/types';
import styles from './Cashier.module.css';

interface CashierProps {
  value: string;
  format: BarcodeFormat;
  displayNumber: string;
  onClose: () => void;
}

const SWIPE_CLOSE_PX = 80;
const WIDE_ASPECT = 1.5;

function usePortrait(): boolean {
  const query = '(orientation: portrait)';
  const [portrait, setPortrait] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = (): void => setPortrait(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return portrait;
}

function useWakeLock(): void {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let disposed = false;

    async function acquire(): Promise<void> {
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (disposed) void lock.release();
        else sentinel = lock;
      } catch {
        sentinel = null;
      }
    }

    function onVisible(): void {
      if (document.visibilityState === 'visible' && (!sentinel || sentinel.released)) {
        void acquire();
      }
    }

    void acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisible);
      void sentinel?.release().catch(() => undefined);
    };
  }, []);
}

function useFullscreen(): void {
  useEffect(() => {
    const root = document.documentElement;
    if (typeof root.requestFullscreen === 'function') {
      root.requestFullscreen().catch(() => undefined);
    }
    return () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    };
  }, []);
}

export function Cashier({ value, format, displayNumber, onClose }: CashierProps) {
  const t = useT();
  const portrait = usePortrait();
  const state = useBarcode(value, format);
  const hasBarcode = format !== 'none';
  const closing = useRef(false);
  const pushed = useRef(false);
  const swipeStart = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useWakeLock();
  useFullscreen();

  useEffect(() => {
    if (!pushed.current) {
      pushed.current = true;
      history.pushState({ cashier: true }, '', window.location.href);
    }
    const onPop = (): void => {
      closing.current = true;
      onCloseRef.current();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function requestClose(): void {
    if (closing.current) return;
    closing.current = true;
    history.back();
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const aspect = state.status === 'ready' ? state.barcode.width / state.barcode.height : 1;
  const rotated = portrait && hasBarcode && (isLinear(format) || aspect > WIDE_ASPECT);

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label={t.card.openFullscreen}
      onClick={requestClose}
      onPointerDown={(event) => {
        swipeStart.current = event.clientY;
      }}
      onPointerUp={(event) => {
        const start = swipeStart.current;
        swipeStart.current = null;
        if (start !== null && event.clientY - start > SWIPE_CLOSE_PX) requestClose();
      }}
    >
      <p className={styles.hint}>{t.cashier.hint}</p>
      <div className={styles.stage}>
        <div className={rotated ? styles.boxRotated : styles.box}>
          {hasBarcode ? (
            <div className={styles.code}>
              <Barcode value={value} format={format} size="cashier" />
            </div>
          ) : null}
          <p className={hasBarcode ? styles.number : styles.numberOnly}>
            {groupNumber(displayNumber)}
          </p>
        </div>
      </div>
      <button type="button" className={styles.close} onClick={requestClose} autoFocus>
        {t.cashier.close}
      </button>
    </div>
  );
}
