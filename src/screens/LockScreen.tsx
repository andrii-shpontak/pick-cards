import { useEffect, useState } from 'react';
import { PinPad } from '../components/PinPad';
import { TypedConfirmDialog } from '../components/TypedConfirmDialog';
import { showToast } from '../components/toastStore';
import { uk } from '../i18n/uk';
import { fillTemplate } from '../lib/template';
import { unlockApp } from '../state/pin';
import { deleteAllData, useSettings } from '../state/store';
import styles from './LockScreen.module.css';

export function LockScreen() {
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
    return outcome.ok ? null : uk.pin.wrong;
  }

  async function wipe(): Promise<void> {
    setForgot(false);
    try {
      await deleteAllData();
    } catch (error) {
      console.error('Failed to delete all data', error);
      showToast(uk.settings.deleteAllFailed);
    }
  }

  return (
    <main className={styles.lock}>
      <div className={styles.logo}>
        {uk.app.wordmark[0]}
        <b>{uk.app.wordmark[1]}</b>
        {uk.app.wordmark[2]}
      </div>
      <h1 className={styles.title}>{uk.pin.enter}</h1>
      <PinPad
        onSubmit={submit}
        disabled={forgot || remainingSeconds > 0}
        status={
          remainingSeconds > 0 ? fillTemplate(uk.pin.retryIn, { seconds: remainingSeconds }) : null
        }
        busyLabel={pinLock?.mode === 'encrypt' ? uk.pin.decrypting : uk.pin.checking}
      />
      <button type="button" className={styles.forgot} onClick={() => setForgot(true)}>
        {uk.pin.forgot}
      </button>
      {forgot ? (
        <TypedConfirmDialog
          title={uk.pin.forgotTitle}
          text={pinLock?.mode === 'encrypt' ? uk.pin.forgotEncrypt : uk.pin.forgotLock}
          word={uk.settings.deleteAllWord}
          inputLabel={uk.settings.deleteAllInput}
          confirmLabel={uk.settings.deleteAllConfirm}
          cancelLabel={uk.settings.deleteAllCancel}
          onConfirm={() => void wipe()}
          onCancel={() => setForgot(false)}
        />
      ) : null}
    </main>
  );
}
