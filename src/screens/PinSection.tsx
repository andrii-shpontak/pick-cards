import { useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PinDialog } from '../components/PinDialog';
import { showToast } from '../components/toastStore';
import { useT } from '../i18n';
import {
  changePin,
  disableEncryption,
  enableEncryption,
  removePin,
  setAutoLockSeconds,
  setPin,
  verifyPin,
} from '../state/pin';
import { useSettings } from '../state/store';
import { Section } from './SettingsSection';
import styles from './Settings.module.css';

type Step =
  | { kind: 'set' }
  | { kind: 'change-current' }
  | { kind: 'change-new'; currentPin: string }
  | { kind: 'remove' }
  | { kind: 'encrypt-warning' }
  | { kind: 'encrypt-pin' }
  | { kind: 'decrypt-pin' };

export function PinSection() {
  const t = useT();
  const autoLockOptions = [
    { seconds: 0, label: t.pin.autoLockNow },
    { seconds: 60, label: t.pin.autoLockMinute },
    { seconds: 300, label: t.pin.autoLockFiveMinutes },
  ];
  const { pinLock } = useSettings();
  const [step, setStep] = useState<Step | null>(null);
  const encrypted = pinLock?.mode === 'encrypt';
  const close = () => setStep(null);

  // Wrong PIN keeps the dialog open; any other outcome closes it with a toast.
  async function finish(ok: boolean, toast: string): Promise<string | null> {
    if (!ok) return t.pin.wrong;
    close();
    showToast(toast);
    return null;
  }

  function renderDialog() {
    if (!step) return null;
    switch (step.kind) {
      case 'set':
        return (
          <PinDialog
            key={step.kind}
            repeat
            title={t.pin.setTitle}
            text={t.pin.setText}
            onSubmit={async (pin) => {
              await setPin(pin);
              return finish(true, t.pin.enabled);
            }}
            onCancel={close}
          />
        );
      case 'change-current':
        return (
          <PinDialog
            key={step.kind}
            title={t.pin.currentTitle}
            text={t.pin.currentText}
            onSubmit={async (pin) => {
              const result = await verifyPin(pin);
              if (!result.ok) return t.pin.wrong;
              setStep({ kind: 'change-new', currentPin: pin });
              return null;
            }}
            onCancel={close}
          />
        );
      case 'change-new':
        return (
          <PinDialog
            key={step.kind}
            repeat
            title={t.pin.newTitle}
            text={t.pin.setText}
            busyLabel={encrypted ? t.pin.encrypting : undefined}
            onSubmit={async (pin) => finish(await changePin(step.currentPin, pin), t.pin.changed)}
            onCancel={close}
          />
        );
      case 'remove':
        return (
          <PinDialog
            key={step.kind}
            title={t.pin.removeTitle}
            text={encrypted ? t.pin.removeEncryptedText : t.pin.removeText}
            busyLabel={encrypted ? t.pin.decrypting : undefined}
            onSubmit={async (pin) => finish(await removePin(pin), t.pin.removed)}
            onCancel={close}
          />
        );
      case 'encrypt-warning':
        return (
          <ConfirmDialog
            title={t.pin.warnTitle}
            text={t.pin.warnText}
            confirmLabel={t.pin.warnConfirm}
            cancelLabel={t.pin.cancel}
            onConfirm={() => setStep({ kind: 'encrypt-pin' })}
            onCancel={close}
          />
        );
      case 'encrypt-pin':
        return (
          <PinDialog
            key={step.kind}
            title={t.pin.encryptTitle}
            text={t.pin.encryptText}
            busyLabel={t.pin.encrypting}
            onSubmit={async (pin) => finish(await enableEncryption(pin), t.pin.encryptionOn)}
            onCancel={close}
          />
        );
      case 'decrypt-pin':
        return (
          <PinDialog
            key={step.kind}
            title={t.pin.decryptTitle}
            text={t.pin.decryptText}
            busyLabel={t.pin.decrypting}
            onSubmit={async (pin) => finish(await disableEncryption(pin), t.pin.encryptionOff)}
            onCancel={close}
          />
        );
    }
  }

  return (
    <Section id="settings-pin" title={t.pin.title}>
      {pinLock ? (
        <>
          <div className={styles.group}>
            <button
              type="button"
              className={styles.action}
              onClick={() => setStep({ kind: 'change-current' })}
            >
              {t.pin.change}
            </button>
            <button
              type="button"
              className={styles.action}
              onClick={() => setStep({ kind: 'remove' })}
            >
              {t.pin.remove}
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={encrypted}
              aria-describedby={encrypted ? undefined : 'settings-encrypt-hint'}
              className={`${styles.action} ${styles.switchRow}`}
              onClick={() => setStep({ kind: encrypted ? 'decrypt-pin' : 'encrypt-warning' })}
            >
              <span>{t.pin.encrypt}</span>
              <span className={encrypted ? styles.switchOn : styles.switchOff} aria-hidden="true">
                <span className={styles.switchKnob} />
              </span>
            </button>
          </div>
          {encrypted ? null : (
            <p id="settings-encrypt-hint" className={styles.hint}>
              {t.pin.explainEncryptOff}
            </p>
          )}
          <p id="settings-autolock" className={`${styles.hint} ${styles.spaced}`}>
            {t.pin.autoLock}
          </p>
          <div className={styles.segmented} role="radiogroup" aria-labelledby="settings-autolock">
            {autoLockOptions.map((option) => (
              <button
                key={option.seconds}
                type="button"
                role="radio"
                aria-checked={pinLock.autoLockSeconds === option.seconds}
                className={
                  pinLock.autoLockSeconds === option.seconds ? styles.segmentOn : styles.segment
                }
                onClick={() => void setAutoLockSeconds(option.seconds)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className={styles.hint}>{encrypted ? t.pin.explainEncrypt : t.pin.explainLock}</p>
          <p className={styles.hint}>{t.pin.weakNote}</p>
        </>
      ) : (
        <>
          <div className={styles.group}>
            <button
              type="button"
              className={styles.action}
              onClick={() => setStep({ kind: 'set' })}
            >
              {t.pin.enable}
            </button>
          </div>
          <p className={styles.hint}>{t.pin.explainOff}</p>
          <p className={styles.hint}>{t.pin.weakNote}</p>
        </>
      )}
      {renderDialog()}
    </Section>
  );
}
