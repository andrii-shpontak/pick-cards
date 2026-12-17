import { useState } from 'react';
import { ShareSheet } from '../components/ShareSheet';
import { uk } from '../i18n/uk';
import { introHref } from './introNext';
import { Section } from './SettingsSection';
import styles from './Settings.module.css';

export function AppSection() {
  const [sharing, setSharing] = useState(false);
  const siteUrl = `${window.location.origin}${import.meta.env.BASE_URL}`;

  return (
    <Section id="settings-app" title={uk.settings.app}>
      <div className={styles.group}>
        <button type="button" className={styles.action} onClick={() => setSharing(true)}>
          {uk.settings.shareApp}
        </button>
        <a className={styles.action} href={introHref('#/settings')}>
          {uk.settings.howItWorks}
        </a>
      </div>
      {sharing ? (
        <ShareSheet
          title={uk.settings.shareAppTitle}
          url={siteUrl}
          shareTitle={uk.app.name}
          shareText={uk.settings.shareAppText}
          onClose={() => setSharing(false)}
        />
      ) : null}
    </Section>
  );
}
