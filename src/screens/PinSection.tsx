import { useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PinDialog } from '../components/PinDialog';
import { showToast } from '../components/toastStore';
import { uk } from '../i18n/uk';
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

const AUTO_LOCK_OPTIONS = [
  { seconds: 0, label: uk.pin.autoLockNow },
  { seconds: 60, label: uk.pin.autoLockMinute },
  { seconds: 300, label: uk.pin.autoLockFiveMinutes },
] as const;

export function PinSection() {
  const { pinLock } = useSettings();
  const [step, setStep] = useState<Step | null>(null);
  const encrypted = pinLock?.mode === 'encrypt';
  const close = () => setStep(null);

  // Wrong PIN keeps the dialog open; any other outcome closes it with a toast.
  async function finish(ok: boolean, toast: string): Promise<string | null> {
    if (!ok) return uk.pin.wrong;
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
            title={uk.pin.setTitle}
            text={uk.pin.setText}
            onSubmit={async (pin) => {
              await setPin(pin);
              return finish(true, uk.pin.enabled);
            }}
            onCancel={close}
          />
        );
      case 'change-current':
        return (
          <PinDialog
            key={step.kind}
            title={uk.pin.currentTitle}
            text={uk.pin.currentText}
            onSubmit={async (pin) => {
              const result = await verifyPin(pin);
              if (!result.ok) return uk.pin.wrong;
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
            title={uk.pin.newTitle}
            text={uk.pin.setText}
            busyLabel={encrypted ? uk.pin.encrypting : undefined}
            onSubmit={async (pin) => finish(await changePin(step.currentPin, pin), uk.pin.changed)}
            onCancel={close}
          />
        );
      case 'remove':
        return (
          <PinDialog
            key={step.kind}
            title={uk.pin.removeTitle}
            text={encrypted ? uk.pin.removeEncryptedText : uk.pin.removeText}
            busyLabel={encrypted ? uk.pin.decrypting : undefined}
            onSubmit={async (pin) => finish(await removePin(pin), uk.pin.removed)}
            onCancel={close}
          />
        );
      case 'encrypt-warning':
        return (
          <ConfirmDialog
            title={uk.pin.warnTitle}
            text={uk.pin.warnText}
            confirmLabel={uk.pin.warnConfirm}
            cancelLabel={uk.pin.cancel}
            onConfirm={() => setStep({ kind: 'encrypt-pin' })}
            onCancel={close}
          />
        );
      case 'encrypt-pin':
        return (
          <PinDialog
            key={step.kind}
            title={uk.pin.encryptTitle}
            text={uk.pin.encryptText}
            busyLabel={uk.pin.encrypting}
            onSubmit={async (pin) => finish(await enableEncryption(pin), uk.pin.encryptionOn)}
            onCancel={close}
          />
        );
      case 'decrypt-pin':
        return (
          <PinDialog
            key={step.kind}
            title={uk.pin.decryptTitle}
            text={uk.pin.decryptText}
            busyLabel={uk.pin.decrypting}
            onSubmit={async (pin) => finish(await disableEncryption(pin), uk.pin.encryptionOff)}
            onCancel={close}
          />
        );
    }
  }

  return (
    <Section id="settings-pin" title={uk.pin.title}>
      {pinLock ? (
        <>
          <div className={styles.group}>
            <button
              type="button"
              className={styles.action}
              onClick={() => setStep({ kind: 'change-current' })}
            >
              {uk.pin.change}
            </button>
            <button
              type="button"
              className={styles.action}
              onClick={() => setStep({ kind: 'remove' })}
            >
              {uk.pin.remove}
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={encrypted}
              aria-describedby={encrypted ? undefined : 'settings-encrypt-hint'}
              className={`${styles.action} ${styles.switchRow}`}
              onClick={() => setStep({ kind: encrypted ? 'decrypt-pin' : 'encrypt-warning' })}
            >
              <span>{uk.pin.encrypt}</span>
              <span className={encrypted ? styles.switchOn : styles.switchOff} aria-hidden="true">
                <span className={styles.switchKnob} />
              </span>
            </button>
          </div>
          {encrypted ? null : (
            <p id="settings-encrypt-hint" className={styles.hint}>
              {uk.pin.explainEncryptOff}
            </p>
          )}
          <p id="settings-autolock" className={`${styles.hint} ${styles.spaced}`}>
            {uk.pin.autoLock}
          </p>
          <div className={styles.segmented} role="radiogroup" aria-labelledby="settings-autolock">
            {AUTO_LOCK_OPTIONS.map((option) => (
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
          <p className={styles.hint}>{encrypted ? uk.pin.explainEncrypt : uk.pin.explainLock}</p>
          <p className={styles.hint}>{uk.pin.weakNote}</p>
        </>
      ) : (
        <>
          <div className={styles.group}>
            <button
              type="button"
              className={styles.action}
              onClick={() => setStep({ kind: 'set' })}
            >
              {uk.pin.enable}
            </button>
          </div>
          <p className={styles.hint}>{uk.pin.explainOff}</p>
          <p className={styles.hint}>{uk.pin.weakNote}</p>
        </>
      )}
      {renderDialog()}
    </Section>
  );
}
