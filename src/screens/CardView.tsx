import { useEffect, useRef, useState } from 'react';
import { Barcode } from '../components/Barcode';
import { CardFace } from '../components/CardFace';
import { IconButton } from '../components/IconButton';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ShareSheet } from '../components/ShareSheet';
import { BackIcon, MoreIcon } from '../components/icons';
import { showToast } from '../components/toastStore';
import { uk } from '../i18n/uk';
import { fillTemplate } from '../lib/template';
import { groupNumber } from '../lib/number';
import { navigate } from '../router';
import { fitsShareLimit, shareUrl } from '../share/link';
import { lastDigits } from '../state/selectors';
import { deleteCard, markUsed, restoreCard, useCard } from '../state/store';
import { Cashier } from './Cashier';
import styles from './CardView.module.css';

export function CardView({ id }: { id: string }) {
  const card = useCard(id);
  const [cashierOpen, setCashierOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [sharing, setSharing] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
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

  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(event: PointerEvent): void {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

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

  async function remove(): Promise<void> {
    if (!card) return;
    const removed = card;
    setConfirmingDelete(false);
    navigate('/', { replace: true });
    await deleteCard(removed.id);
    showToast(uk.card.deleted, {
      durationMs: 5000,
      action: { label: uk.card.undo, onClick: () => void restoreCard(removed) },
    });
  }

  return (
    <main className={styles.page}>
      <header className={styles.top}>
        <IconButton label={uk.card.back} onClick={() => navigate('/', { replace: true })}>
          <BackIcon />
        </IconButton>
        <div className={styles.topActions}>
          <button
            type="button"
            className={styles.edit}
            onClick={() => navigate(`/card/${encodeURIComponent(id)}/edit`, { fromCard: true })}
          >
            {uk.card.edit}
          </button>
          <div ref={menuRef} className={styles.menuWrap}>
            <button
              ref={menuButtonRef}
              type="button"
              className={styles.menuButton}
              aria-label={uk.card.menu}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <MoreIcon />
            </button>
            {menuOpen ? (
              <div className={styles.menu} role="menu" aria-label={uk.card.menu}>
                <button
                  type="button"
                  role="menuitem"
                  className={styles.menuItem}
                  autoFocus
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirmingDelete(true);
                  }}
                >
                  {uk.card.delete}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <CardFace color={card.color} coverImageId={card.coverImageId} className={styles.face}>
        <h1 className={styles.name}>{card.name}</h1>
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
        aria-label={`${groupNumber(shownNumber)}. ${uk.card.copyNumber}`}
        onClick={() => void copyNumber()}
      >
        {groupNumber(shownNumber)}
      </button>

      {card.note ? <p className={styles.note}>{card.note}</p> : null}

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.secondary}
          onClick={() => {
            if (fitsShareLimit(card)) setSharing(true);
            else showToast(uk.share.tooLong);
          }}
        >
          {uk.card.share}
        </button>
        <button type="button" className={styles.primary} onClick={() => setCashierOpen(true)}>
          {uk.card.fullscreen}
        </button>
      </div>

      {confirmingDelete ? (
        <ConfirmDialog
          title={uk.card.deleteTitle}
          text={uk.card.deleteText}
          confirmLabel={uk.card.delete}
          cancelLabel={uk.card.deleteCancel}
          onConfirm={() => void remove()}
          onCancel={() => setConfirmingDelete(false)}
        />
      ) : null}

      {sharing ? (
        <ShareSheet
          title={uk.card.share}
          url={shareUrl(card)}
          shareTitle={card.name}
          shareText={fillTemplate(uk.card.shareText, { name: card.name })}
          warning={uk.card.shareWarning}
          footnote={uk.card.shareFootnote}
          onClose={() => setSharing(false)}
        />
      ) : null}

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
