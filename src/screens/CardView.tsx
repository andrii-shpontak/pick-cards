import { useEffect, useRef, useState } from 'react';
import { Barcode } from '../components/Barcode';
import { CardFace } from '../components/CardFace';
import { IconButton } from '../components/IconButton';
import { BackIcon } from '../components/icons';
import { showToast } from '../components/toastStore';
import { uk } from '../i18n/uk';
import { groupNumber } from '../lib/number';
import { navigate } from '../router';
import { lastDigits } from '../state/selectors';
import { markUsed, useCard } from '../state/store';
import { Cashier } from './Cashier';
import styles from './CardView.module.css';

export function CardView({ id }: { id: string }) {
  const card = useCard(id);
  const [cashierOpen, setCashierOpen] = useState(false);
  const usedFor = useRef<string | null>(null);
  const missing = card === undefined;

  useEffect(() => {
    if (missing) navigate('/', { replace: true });
  }, [missing]);

  useEffect(() => {
    if (missing || usedFor.current === id) return;
    usedFor.current = id;
    void markUsed(id);
  }, [id, missing]);

  if (!card) return null;

  const shownNumber = card.displayNumber ?? card.number;
  const hasBarcode = card.format !== 'none';

  async function copyNumber(): Promise<void> {
    try {
      await navigator.clipboard.writeText(card?.number ?? '');
      showToast(uk.card.copied);
    } catch {
      showToast(uk.card.copyFailed);
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.top}>
        <IconButton label={uk.card.back} onClick={() => navigate('/', { replace: true })}>
          <BackIcon />
        </IconButton>
      </header>

      <CardFace color={card.color} coverImageId={card.coverImageId} className={styles.face}>
        <span className={styles.name}>{card.name}</span>
        <small className={styles.digits}>•••• {lastDigits(card)}</small>
      </CardFace>

      {hasBarcode ? (
        <>
          <button
            type="button"
            className={styles.plate}
            aria-label={uk.card.openFullscreen}
            onClick={() => setCashierOpen(true)}
          >
            <Barcode value={card.number} format={card.format} />
          </button>
          <p className={styles.hint}>{uk.card.hint}</p>
        </>
      ) : null}

      <button
        type="button"
        className={hasBarcode ? styles.number : styles.numberBig}
        aria-label={`${uk.card.copyNumber}: ${shownNumber}`}
        onClick={() => void copyNumber()}
      >
        {groupNumber(shownNumber)}
      </button>

      {card.note ? <p className={styles.note}>{card.note}</p> : null}

      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => setCashierOpen(true)}>
          {uk.card.fullscreen}
        </button>
      </div>

      {cashierOpen ? (
        <Cashier
          value={card.number}
          format={card.format}
          displayNumber={shownNumber}
          onClose={() => setCashierOpen(false)}
        />
      ) : null}
    </main>
  );
}
