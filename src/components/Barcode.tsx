import { isLinear } from '../barcode/formats';
import { useBarcode } from '../barcode/useBarcode';
import { useT } from '../i18n';
import type { BarcodeFormat } from '../model/types';
import styles from './Barcode.module.css';

interface BarcodeProps {
  value: string;
  format: BarcodeFormat;
  size?: 'compact' | 'cashier';
  className?: string;
}

export function Barcode({ value, format, size = 'compact', className }: BarcodeProps) {
  const t = useT();
  const state = useBarcode(value, format);
  const sizeClass =
    size === 'compact' ? styles.compact : isLinear(format) ? styles.cashierLinear : styles.cashier;
  const classes = [styles.plate, sizeClass, className].filter(Boolean).join(' ');

  if (state.status === 'ready') {
    const { barcode } = state;
    return (
      <img
        className={classes}
        src={barcode.dataUrl}
        width={barcode.width}
        height={barcode.height}
        alt={t.barcode.alt}
        draggable={false}
      />
    );
  }
  return (
    <div
      className={`${classes} ${styles.message}`}
      role={state.status === 'error' ? 'alert' : 'status'}
    >
      {state.status === 'error' ? t.barcode.renderError : t.barcode.loading}
    </div>
  );
}
