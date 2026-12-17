import { useEffect, useState } from 'react';
import { showToast } from '../components/toastStore';
import { useT } from '../i18n';
import { formatBytes, readPersisted, readUsage } from '../lib/storage';
import { fillTemplate } from '../lib/template';
import { requestPersistentStorage } from '../state/persistence';
import { Section } from './SettingsSection';
import styles from './Settings.module.css';

export function StorageSection() {
  const t = useT();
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
    showToast(
      {
        granted: t.settings.storageGranted,
        denied: t.settings.storageDenied,
        unsupported: t.settings.storageUnsupported,
      }[result],
    );
    if (result !== 'unsupported') setPersisted(await readPersisted());
  }

  const status =
    persisted === null
      ? t.settings.storageUnknown
      : persisted
        ? t.settings.storagePersisted
        : t.settings.storageNotPersisted;

  return (
    <Section id="settings-storage" title={t.settings.storage}>
      <div className={styles.group}>
        <p className={styles.row} role="status">
          {status}
        </p>
        {persisted ? null : (
          <button type="button" className={styles.action} onClick={() => void request()}>
            {t.settings.storageRequest}
          </button>
        )}
      </div>
      {usage === null ? null : (
        <p className={styles.hint}>
          {fillTemplate(t.settings.storageUsage, { size: formatBytes(usage) })}
        </p>
      )}
    </Section>
  );
}
