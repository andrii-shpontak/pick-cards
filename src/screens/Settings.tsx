import { useRef, useState, type ChangeEvent } from 'react';
import { suppressAutoLockForPicker } from '../state/pickerSuppression';
import { exportToFile } from '../backup/exportFile';
import { decryptBackup } from '../backup/encrypted';
import {
  parseBackup,
  planImport,
  type Backup,
  type BackupErrorKind,
  type EncryptedBackup,
} from '../backup/format';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PinDialog } from '../components/PinDialog';
import { ImportPreviewDialog } from '../components/ImportPreviewDialog';
import { showToast } from '../components/toastStore';
import { IconButton } from '../components/IconButton';
import { BackIcon } from '../components/icons';
import { uk } from '../i18n/uk';
import type { ThemeSetting } from '../model/types';
import { fillTemplate } from '../lib/template';
import { plural } from '../lib/plural';
import { navigate } from '../router';
import { importBackup, updateSettings, useAppState, useSettings } from '../state/store';
import { AboutSection } from './AboutSection';
import { AppSection } from './AppSection';
import { DeleteAllSection } from './DeleteAllSection';
import { PinSection } from './PinSection';
import { Section } from './SettingsSection';
import { StorageSection } from './StorageSection';
import styles from './Settings.module.css';

const THEME_OPTIONS: { value: ThemeSetting; label: string }[] = [
  { value: 'system', label: uk.settings.themeSystem },
  { value: 'light', label: uk.settings.themeLight },
  { value: 'dark', label: uk.settings.themeDark },
];

function ThemeSection() {
  const { theme } = useSettings();
  return (
    <Section id="settings-theme" title={uk.settings.theme}>
      <div className={styles.segmented} role="radiogroup" aria-labelledby="settings-theme">
        {THEME_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={theme === option.value}
            className={theme === option.value ? styles.segmentOn : styles.segment}
            onClick={() => void updateSettings({ theme: option.value })}
          >
            {option.label}
          </button>
        ))}
      </div>
    </Section>
  );
}

const ERROR_TEXT: Record<BackupErrorKind, string> = {
  'not-json': uk.backup.errorNotJson,
  'not-pick-cards': uk.backup.errorNotPickCards,
  'unsupported-version': uk.backup.errorUnsupportedVersion,
  invalid: uk.backup.errorInvalid,
};

const dateFormat = new Intl.DateTimeFormat('uk-UA', { dateStyle: 'long' });

function BackupSection() {
  const { lastBackupAt } = useSettings();
  const { cards } = useAppState();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [encrypted, setEncrypted] = useState<EncryptedBackup | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onFile(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    let text: string;
    try {
      text = await file.text();
    } catch (error) {
      console.error('Failed to read backup file', error);
      showToast(uk.backup.readFailed);
      return;
    }
    const result = parseBackup(text);
    if (!result.ok) showToast(ERROR_TEXT[result.error], { durationMs: 7000 });
    else if ('encrypted' in result) setEncrypted(result.encrypted);
    else setPending(result.backup);
  }

  async function unlockBackup(pin: string): Promise<string | null> {
    if (!encrypted) return null;
    const result = await decryptBackup(encrypted, pin);
    if (!result.ok) return result.error === 'wrong-pin' ? uk.pin.wrong : uk.backup.errorInvalid;
    setEncrypted(null);
    setPending(result.backup);
    return null;
  }

  async function runImport(mode: 'merge' | 'replace'): Promise<void> {
    if (!pending || busy) return;
    const backup = pending;
    setBusy(true);
    setPending(null);
    setConfirmReplace(false);
    try {
      const result = await importBackup(backup, mode);
      if (result) {
        const template = mode === 'replace' ? uk.backup.replaced : uk.backup.imported;
        showToast(fillTemplate(template, { count: result.added }));
      }
    } catch (error) {
      console.error('Failed to import backup', error);
      showToast(uk.backup.importFailed);
    } finally {
      setBusy(false);
    }
  }

  const preview = pending
    ? planImport(pending, 'merge', { existingCards: cards, existingCoverIds: new Set() })
    : null;

  return (
    <Section id="settings-backup" title={uk.backup.title}>
      <div className={styles.group}>
        <button
          type="button"
          className={styles.action}
          disabled={busy}
          onClick={() => void exportToFile()}
        >
          {uk.backup.export}
        </button>
        <button
          type="button"
          className={styles.action}
          disabled={busy}
          onClick={() => {
            suppressAutoLockForPicker(fileInput.current);
            fileInput.current?.click();
          }}
        >
          {uk.backup.import}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => void onFile(event)}
        />
      </div>
      <p className={styles.hint}>
        {lastBackupAt === undefined
          ? uk.backup.never
          : fillTemplate(uk.backup.lastBackup, {
              date: dateFormat.format(lastBackupAt).replace(/\s*р\.$/, ''),
            })}
      </p>
      {encrypted && (
        <PinDialog
          title={uk.pin.importTitle}
          text={uk.pin.importText}
          busyLabel={uk.pin.decrypting}
          onSubmit={unlockBackup}
          onCancel={() => setEncrypted(null)}
        />
      )}
      {pending && preview && !confirmReplace && (
        <ImportPreviewDialog
          title={fillTemplate(
            plural(
              pending.cards.length,
              uk.backup.previewTitleOne,
              uk.backup.previewTitleFew,
              uk.backup.previewTitleMany,
            ),
            { count: pending.cards.length },
          )}
          text={
            pending.cards.length === 0
              ? uk.backup.previewEmpty
              : fillTemplate(uk.backup.previewMerge, {
                  added: preview.cards.length,
                  skipped: preview.skipped,
                })
          }
          canImport={pending.cards.length > 0}
          onMerge={() => void runImport('merge')}
          onReplace={() => setConfirmReplace(true)}
          onCancel={() => setPending(null)}
        />
      )}
      {pending && confirmReplace && (
        <ConfirmDialog
          title={uk.backup.replaceTitle}
          text={uk.backup.replaceText}
          confirmLabel={uk.backup.replaceConfirm}
          cancelLabel={uk.backup.cancel}
          onConfirm={() => void runImport('replace')}
          onCancel={() => setConfirmReplace(false)}
        />
      )}
    </Section>
  );
}

export function Settings() {
  return (
    <main className={styles.settings}>
      <header className={styles.top}>
        <IconButton label={uk.settings.back} onClick={() => navigate('/', { replace: true })}>
          <BackIcon />
        </IconButton>
        <h1 className={styles.title}>{uk.settings.title}</h1>
      </header>
      <ThemeSection />
      <PinSection />
      <BackupSection />
      <StorageSection />
      <AppSection />
      <AboutSection />
      <DeleteAllSection />
    </main>
  );
}
