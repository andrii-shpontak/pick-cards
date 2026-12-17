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
import { intlLocale, useLanguage, useT, type LanguageSetting } from '../i18n';
import type { ThemeSetting } from '../model/types';
import { fillTemplate } from '../lib/template';
import { pluralFor } from '../lib/plural';
import { navigate } from '../router';
import { importBackup, updateSettings, useAppState, useSettings } from '../state/store';
import { AboutSection } from './AboutSection';
import { AppSection } from './AppSection';
import { DeleteAllSection } from './DeleteAllSection';
import { PinSection } from './PinSection';
import { Section } from './SettingsSection';
import { StorageSection } from './StorageSection';
import styles from './Settings.module.css';

function LanguageSection() {
  const t = useT();
  const { language = 'auto' } = useSettings();
  const options: { value: LanguageSetting; label: string }[] = [
    { value: 'auto', label: t.settings.languageAuto },
    { value: 'uk', label: t.settings.languageUk },
    { value: 'en', label: t.settings.languageEn },
  ];
  return (
    <Section id="settings-language" title={t.settings.language}>
      <div className={styles.segmented} role="radiogroup" aria-labelledby="settings-language">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={language === option.value}
            className={language === option.value ? styles.segmentOn : styles.segment}
            onClick={() => void updateSettings({ language: option.value })}
          >
            {option.label}
          </button>
        ))}
      </div>
    </Section>
  );
}

function ThemeSection() {
  const t = useT();
  const { theme } = useSettings();
  const options: { value: ThemeSetting; label: string }[] = [
    { value: 'system', label: t.settings.themeSystem },
    { value: 'light', label: t.settings.themeLight },
    { value: 'dark', label: t.settings.themeDark },
  ];
  return (
    <Section id="settings-theme" title={t.settings.theme}>
      <div className={styles.segmented} role="radiogroup" aria-labelledby="settings-theme">
        {options.map((option) => (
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

function BackupSection() {
  const t = useT();
  const language = useLanguage();
  const errorText: Record<BackupErrorKind, string> = {
    'not-json': t.backup.errorNotJson,
    'not-pick-cards': t.backup.errorNotPickCards,
    'unsupported-version': t.backup.errorUnsupportedVersion,
    invalid: t.backup.errorInvalid,
  };
  const formatDate = (timestamp: number): string => {
    const formatted = new Intl.DateTimeFormat(intlLocale(language), { dateStyle: 'long' }).format(
      timestamp,
    );
    return language === 'uk' ? formatted.replace(/\s*р\.$/, '') : formatted;
  };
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
      showToast(t.backup.readFailed);
      return;
    }
    const result = parseBackup(text);
    if (!result.ok) showToast(errorText[result.error], { durationMs: 7000 });
    else if ('encrypted' in result) setEncrypted(result.encrypted);
    else setPending(result.backup);
  }

  async function unlockBackup(pin: string): Promise<string | null> {
    if (!encrypted) return null;
    const result = await decryptBackup(encrypted, pin);
    if (!result.ok) return result.error === 'wrong-pin' ? t.pin.wrong : t.backup.errorInvalid;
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
        const template = mode === 'replace' ? t.backup.replaced : t.backup.imported;
        showToast(fillTemplate(template, { count: result.added }));
      }
    } catch (error) {
      console.error('Failed to import backup', error);
      showToast(t.backup.importFailed);
    } finally {
      setBusy(false);
    }
  }

  const preview = pending
    ? planImport(pending, 'merge', { existingCards: cards, existingCoverIds: new Set() })
    : null;

  return (
    <Section id="settings-backup" title={t.backup.title}>
      <div className={styles.group}>
        <button
          type="button"
          className={styles.action}
          disabled={busy}
          onClick={() => void exportToFile()}
        >
          {t.backup.export}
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
          {t.backup.import}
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
          ? t.backup.never
          : fillTemplate(t.backup.lastBackup, {
              date: formatDate(lastBackupAt),
            })}
      </p>
      {encrypted && (
        <PinDialog
          title={t.pin.importTitle}
          text={t.pin.importText}
          busyLabel={t.pin.decrypting}
          onSubmit={unlockBackup}
          onCancel={() => setEncrypted(null)}
        />
      )}
      {pending && preview && !confirmReplace && (
        <ImportPreviewDialog
          title={fillTemplate(
            pluralFor(
              language,
              pending.cards.length,
              t.backup.previewTitleOne,
              t.backup.previewTitleFew,
              t.backup.previewTitleMany,
            ),
            { count: pending.cards.length },
          )}
          text={
            pending.cards.length === 0
              ? t.backup.previewEmpty
              : fillTemplate(t.backup.previewMerge, {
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
          title={t.backup.replaceTitle}
          text={t.backup.replaceText}
          confirmLabel={t.backup.replaceConfirm}
          cancelLabel={t.backup.cancel}
          onConfirm={() => void runImport('replace')}
          onCancel={() => setConfirmReplace(false)}
        />
      )}
    </Section>
  );
}

export function Settings() {
  const t = useT();
  return (
    <main className={styles.settings}>
      <header className={styles.top}>
        <IconButton label={t.settings.back} onClick={() => navigate('/', { replace: true })}>
          <BackIcon />
        </IconButton>
        <h1 className={styles.title}>{t.settings.title}</h1>
      </header>
      <ThemeSection />
      <LanguageSection />
      <PinSection />
      <BackupSection />
      <StorageSection />
      <AppSection />
      <AboutSection />
      <DeleteAllSection />
    </main>
  );
}
