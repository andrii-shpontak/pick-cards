import { useEffect, useState } from 'react';
import type { BarcodeFormat } from '../model/types';
import { renderBarcode, type RenderedBarcode } from './render';

export type BarcodeState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; barcode: RenderedBarcode };

interface Settled {
  key: string;
  state: BarcodeState;
}

export function useBarcode(value: string, format: BarcodeFormat): BarcodeState {
  const key = `${format}:${value}`;
  const [settled, setSettled] = useState<Settled | null>(null);

  useEffect(() => {
    let cancelled = false;
    renderBarcode(value, format).then(
      (barcode) => {
        if (!cancelled) setSettled({ key, state: { status: 'ready', barcode } });
      },
      () => {
        if (!cancelled) setSettled({ key, state: { status: 'error' } });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key, value, format]);

  return settled?.key === key ? settled.state : { status: 'loading' };
}
