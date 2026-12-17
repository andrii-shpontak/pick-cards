import { useState } from 'react';
import { ShareSheet } from '../components/ShareSheet';
import { useT } from '../i18n';
import { introHref } from './introNext';
import { Section } from './SettingsSection';
import styles from './Settings.module.css';

export function AppSection() {
  const t = useT();
  const [sharing, setSharing] = useState(false);
  const siteUrl = `${window.location.origin}${import.meta.env.BASE_URL}`;

  return (
    <Section id="settings-app" title={t.settings.app}>
      <div className={styles.group}>
        <button type="button" className={styles.action} onClick={() => setSharing(true)}>
          {t.settings.shareApp}
        </button>
        <a className={styles.action} href={introHref('#/settings')}>
          {t.settings.howItWorks}
        </a>
      </div>
      {sharing ? (
        <ShareSheet
          title={t.settings.shareAppTitle}
          url={siteUrl}
          shareTitle={t.app.name}
          shareText={t.settings.shareAppText}
          onClose={() => setSharing(false)}
        />
      ) : null}
    </Section>
  );
}
