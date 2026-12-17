import { useEffect, useRef, useState } from 'react';
import { Barcode } from '../components/Barcode';
import { CardFace } from '../components/CardFace';
import { IconButton } from '../components/IconButton';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ShareSheet } from '../components/ShareSheet';
import { BackIcon, MoreIcon } from '../components/icons';
import { showToast } from '../components/toastStore';
import { useT } from '../i18n';
import { fillTemplate } from '../lib/template';
import { groupNumber } from '../lib/number';
import { navigate } from '../router';
import { fitsShareLimit, shareUrl } from '../share/link';
import { lastDigits } from '../state/selectors';
import { deleteCard, markUsed, restoreCard, useCard } from '../state/store';
import { Cashier } from './Cashier';
import styles from './CardView.module.css';

export function CardView({ id }: { id: string }) {
  const t = useT();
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
      showToast(t.card.copied);
    } catch {
      showToast(t.card.copyFailed);
    }
  }

  async function remove(): Promise<void> {
    if (!card) return;
    const removed = card;
    setConfirmingDelete(false);
    navigate('/', { replace: true });
    await deleteCard(removed.id);
    showToast(t.card.deleted, {
      durationMs: 5000,
      action: { label: t.card.undo, onClick: () => void restoreCard(removed) },
    });
  }

  return (
    <main className={styles.page}>
      <header className={styles.top}>
        <IconButton label={t.card.back} onClick={() => navigate('/', { replace: true })}>
          <BackIcon />
        </IconButton>
        <div className={styles.topActions}>
          <button
            type="button"
            className={styles.edit}
            onClick={() => navigate(`/card/${encodeURIComponent(id)}/edit`, { fromCard: true })}
          >
            {t.card.edit}
          </button>
          <div ref={menuRef} className={styles.menuWrap}>
            <button
              ref={menuButtonRef}
              type="button"
              className={styles.menuButton}
              aria-label={t.card.menu}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <MoreIcon />
            </button>
            {menuOpen ? (
              <div className={styles.menu} role="menu" aria-label={t.card.menu}>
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
                  {t.card.delete}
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
            aria-label={t.card.openFullscreen}
            onClick={() => setCashierOpen(true)}
          >
            <Barcode value={card.number} format={card.format} />
          </button>
          <p className={styles.hint}>{t.card.hint}</p>
        </>
      ) : null}

      <button
        type="button"
        className={hasBarcode ? styles.number : styles.numberBig}
        aria-label={`${groupNumber(shownNumber)}. ${t.card.copyNumber}`}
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
            else showToast(t.share.tooLong);
          }}
        >
          {t.card.share}
        </button>
        <button type="button" className={styles.primary} onClick={() => setCashierOpen(true)}>
          {t.card.fullscreen}
        </button>
      </div>

      {confirmingDelete ? (
        <ConfirmDialog
          title={t.card.deleteTitle}
          text={t.card.deleteText}
          confirmLabel={t.card.delete}
          cancelLabel={t.card.deleteCancel}
          onConfirm={() => void remove()}
          onCancel={() => setConfirmingDelete(false)}
        />
      ) : null}

      {sharing ? (
        <ShareSheet
          title={t.card.share}
          url={shareUrl(card)}
          shareTitle={card.name}
          shareText={fillTemplate(t.card.shareText, { name: card.name })}
          warning={t.card.shareWarning}
          footnote={t.card.shareFootnote}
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
