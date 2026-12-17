import { useState } from 'react';
import { duplicateKey } from '../backup/format';
import { Barcode } from '../components/Barcode';
import { CardFace } from '../components/CardFace';
import { showToast } from '../components/toastStore';
import { useT } from '../i18n';
import { groupNumber } from '../lib/number';
import { navigate } from '../router';
import { introHref } from './introNext';
import { decodeShare } from '../share/link';
import { addCard, useCards, useSettings } from '../state/store';
import styles from './ImportCard.module.css';

export function ImportCard({ param }: { param: string }) {
  const t = useT();
  const cards = useCards();
  const settings = useSettings();
  const [busy, setBusy] = useState(false);
  const payload = decodeShare(param);

  if (!payload) {
    return (
      <main className={styles.page}>
        <h1 className={styles.title}>{t.importCard.brokenTitle}</h1>
        <p className={styles.text} role="alert">
          {t.importCard.brokenText}
        </p>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.primary}
            onClick={() => navigate('/', { replace: true })}
          >
            {t.importCard.home}
          </button>
        </div>
      </main>
    );
  }

  const incoming = { number: payload.num, format: payload.f };
  const existing = cards.find((card) => duplicateKey(card) === duplicateKey(incoming));
  const shownNumber = payload.dn ?? payload.num;
  const hasBarcode = payload.f !== 'none';

  async function add(): Promise<void> {
    if (!payload || busy) return;
    setBusy(true);
    try {
      const card = await addCard({
        name: payload.n,
        number: payload.num,
        format: payload.f,
        color: payload.c,
        ...(payload.dn ? { displayNumber: payload.dn } : null),
        ...(payload.note ? { note: payload.note } : null),
      });
      navigate(`/card/${encodeURIComponent(card.id)}`, { replace: true });
    } catch {
      setBusy(false);
      showToast(t.importCard.addFailed);
    }
  }

  return (
    <main className={styles.page}>
      {settings.onboardingDone ? null : (
        <section className={styles.introCard}>
          <p className={styles.introText}>{t.importCard.introText}</p>
          <a className={styles.introButton} href={introHref(`#/import?c=${param}`)}>
            {t.importCard.introAction}
          </a>
        </section>
      )}

      <h1 className={styles.title}>{t.importCard.title}</h1>

      <CardFace color={payload.c} className={styles.face}>
        <span className={styles.name}>{payload.n}</span>
        <small className={styles.digits}>•••• {shownNumber.replace(/\s+/g, '').slice(-4)}</small>
      </CardFace>

      {hasBarcode ? (
        <div className={styles.plate}>
          <Barcode value={payload.num} format={payload.f} />
        </div>
      ) : null}

      <p className={styles.number}>{groupNumber(shownNumber)}</p>

      {payload.note ? (
        <p className={styles.note}>
          <span className={styles.noteLabel}>{t.importCard.note}</span>
          {payload.note}
        </p>
      ) : null}

      {existing ? (
        <p className={styles.duplicate} role="status">
          {t.importCard.duplicate}
        </p>
      ) : null}

      <div className={styles.actions}>
        {existing ? (
          <button
            type="button"
            className={styles.primary}
            onClick={() => navigate(`/card/${encodeURIComponent(existing.id)}`, { replace: true })}
          >
            {t.importCard.openExisting}
          </button>
        ) : (
          <button
            type="button"
            className={styles.primary}
            disabled={busy}
            onClick={() => void add()}
          >
            {t.importCard.add}
          </button>
        )}
        <button
          type="button"
          className={styles.secondary}
          onClick={() => navigate('/', { replace: true })}
        >
          {t.importCard.cancel}
        </button>
      </div>
    </main>
  );
}
