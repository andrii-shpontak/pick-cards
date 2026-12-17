import { useEffect, useState } from 'react';
import { showToast } from '../components/toastStore';
import { uk } from '../i18n/uk';
import { formatBytes, readPersisted, readUsage } from '../lib/storage';
import { fillTemplate } from '../lib/template';
import { requestPersistentStorage } from '../state/persistence';
import { Section } from './SettingsSection';
import styles from './Settings.module.css';

const RESULT_TOAST = {
  granted: uk.settings.storageGranted,
  denied: uk.settings.storageDenied,
  unsupported: uk.settings.storageUnsupported,
} as const;

export function StorageSection() {
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [usage, setUsage] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    void readPersisted().then((value) => active && setPersisted(value));
    void readUsage().then((value) => active && setUsage(value));
    return () => {
      active = false;
    };
  }, []);

  async function request(): Promise<void> {
    const result = await requestPersistentStorage();
    showToast(RESULT_TOAST[result]);
    if (result !== 'unsupported') setPersisted(await readPersisted());
  }

  const status =
    persisted === null
      ? uk.settings.storageUnknown
      : persisted
        ? uk.settings.storagePersisted
        : uk.settings.storageNotPersisted;

  return (
    <Section id="settings-storage" title={uk.settings.storage}>
      <div className={styles.group}>
        <p className={styles.row} role="status">
          {status}
        </p>
        {persisted ? null : (
          <button type="button" className={styles.action} onClick={() => void request()}>
            {uk.settings.storageRequest}
          </button>
        )}
      </div>
      {usage === null ? null : (
        <p className={styles.hint}>
          {fillTemplate(uk.settings.storageUsage, { size: formatBytes(usage) })}
        </p>
      )}
    </Section>
  );
}
