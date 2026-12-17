import { useState } from 'react';
import { TypedConfirmDialog } from '../components/TypedConfirmDialog';
import { showToast } from '../components/toastStore';
import { uk } from '../i18n/uk';
import { navigate } from '../router';
import { deleteAllData } from '../state/store';
import { Section } from './SettingsSection';
import styles from './Settings.module.css';

export function DeleteAllSection() {
  const [open, setOpen] = useState(false);

  async function wipe(): Promise<void> {
    setOpen(false);
    try {
      await deleteAllData();
    } catch (error) {
      console.error('Failed to delete all data', error);
      showToast(uk.settings.deleteAllFailed);
      return;
    }
    showToast(uk.settings.deleteAllDone);
    navigate('/intro', { replace: true });
  }

  return (
    <Section id="settings-delete" title={uk.settings.deleteAll}>
      <div className={styles.group}>
        <button
          type="button"
          className={`${styles.action} ${styles.actionDanger}`}
          onClick={() => setOpen(true)}
        >
          {uk.settings.deleteAll}
        </button>
      </div>
      {open ? (
        <TypedConfirmDialog
          title={uk.settings.deleteAllTitle}
          text={uk.settings.deleteAllText}
          word={uk.settings.deleteAllWord}
          inputLabel={uk.settings.deleteAllInput}
          confirmLabel={uk.settings.deleteAllConfirm}
          cancelLabel={uk.settings.deleteAllCancel}
          onConfirm={() => void wipe()}
          onCancel={() => setOpen(false)}
        />
      ) : null}
    </Section>
  );
}
