import { useState } from 'react';
import { TypedConfirmDialog } from '../components/TypedConfirmDialog';
import { showToast } from '../components/toastStore';
import { useT } from '../i18n';
import { navigate } from '../router';
import { deleteAllData } from '../state/store';
import { Section } from './SettingsSection';
import styles from './Settings.module.css';

export function DeleteAllSection() {
  const t = useT();
  const [open, setOpen] = useState(false);

  async function wipe(): Promise<void> {
    setOpen(false);
    try {
      await deleteAllData();
    } catch (error) {
      console.error('Failed to delete all data', error);
      showToast(t.settings.deleteAllFailed);
      return;
    }
    showToast(t.settings.deleteAllDone);
    navigate('/intro', { replace: true });
  }

  return (
    <Section id="settings-delete" title={t.settings.deleteAll}>
      <div className={styles.group}>
        <button
          type="button"
          className={`${styles.action} ${styles.actionDanger}`}
          onClick={() => setOpen(true)}
        >
          {t.settings.deleteAll}
        </button>
      </div>
      {open ? (
        <TypedConfirmDialog
          title={t.settings.deleteAllTitle}
          text={t.settings.deleteAllText}
          word={t.settings.deleteAllWord}
          inputLabel={t.settings.deleteAllInput}
          confirmLabel={t.settings.deleteAllConfirm}
          cancelLabel={t.settings.deleteAllCancel}
          onConfirm={() => void wipe()}
          onCancel={() => setOpen(false)}
        />
      ) : null}
    </Section>
  );
}
