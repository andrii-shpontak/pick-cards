import { useEffect, useState } from 'react';
import { PinPad } from '../components/PinPad';
import { TypedConfirmDialog } from '../components/TypedConfirmDialog';
import { showToast } from '../components/toastStore';
import { useT } from '../i18n';
import { fillTemplate } from '../lib/template';
import { unlockApp } from '../state/pin';
import { deleteAllData, useSettings } from '../state/store';
import styles from './LockScreen.module.css';

export function LockScreen() {
  const t = useT();
  const { pinLock, pinThrottle } = useSettings();
  const [now, setNow] = useState(() => Date.now());
  const lockedUntil = pinThrottle?.lockedUntil ?? 0;
  const [forgot, setForgot] = useState(false);
  const remainingSeconds = Math.max(0, Math.ceil((lockedUntil - now) / 1000));

  useEffect(() => {
    if (lockedUntil <= Date.now()) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= lockedUntil) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [lockedUntil]);

  async function submit(pin: string): Promise<string | null> {
    const outcome = await unlockApp(pin);
    setNow(Date.now());
    return outcome.ok ? null : t.pin.wrong;
  }

  async function wipe(): Promise<void> {
    setForgot(false);
    try {
      await deleteAllData();
    } catch (error) {
      console.error('Failed to delete all data', error);
      showToast(t.settings.deleteAllFailed);
    }
  }

  return (
    <main className={styles.lock}>
      <div className={styles.logo}>
        {t.app.wordmark[0]}
        <b>{t.app.wordmark[1]}</b>
        {t.app.wordmark[2]}
      </div>
      <h1 className={styles.title}>{t.pin.enter}</h1>
      <PinPad
        onSubmit={submit}
        disabled={forgot || remainingSeconds > 0}
        status={
          remainingSeconds > 0 ? fillTemplate(t.pin.retryIn, { seconds: remainingSeconds }) : null
        }
        busyLabel={pinLock?.mode === 'encrypt' ? t.pin.decrypting : t.pin.checking}
      />
      <button type="button" className={styles.forgot} onClick={() => setForgot(true)}>
        {t.pin.forgot}
      </button>
      {forgot ? (
        <TypedConfirmDialog
          title={t.pin.forgotTitle}
          text={pinLock?.mode === 'encrypt' ? t.pin.forgotEncrypt : t.pin.forgotLock}
          word={t.settings.deleteAllWord}
          inputLabel={t.settings.deleteAllInput}
          confirmLabel={t.settings.deleteAllConfirm}
          cancelLabel={t.settings.deleteAllCancel}
          onConfirm={() => void wipe()}
          onCancel={() => setForgot(false)}
        />
      ) : null}
    </main>
  );
}
