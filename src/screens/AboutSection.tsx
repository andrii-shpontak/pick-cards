import { useState } from 'react';
import { showToast } from '../components/toastStore';
import { uk } from '../i18n/uk';
import { fillTemplate } from '../lib/template';
import { checkForUpdate } from '../lib/updates';
import { Section } from './SettingsSection';
import styles from './Settings.module.css';

const REPOSITORY_URL = 'https://github.com/andrii-shpontak/pick-cards';

const LICENSES_URL = `${import.meta.env.BASE_URL}THIRD_PARTY_LICENSES.txt`;

const UPDATE_TOAST = {
  latest: uk.settings.upToDate,
  found: uk.settings.updateFound,
  unavailable: uk.settings.updateUnavailable,
} as const;

export function AboutSection() {
  const [checking, setChecking] = useState(false);

  async function check(): Promise<void> {
    setChecking(true);
    try {
      showToast(UPDATE_TOAST[await checkForUpdate()]);
    } catch (error) {
      console.error('Failed to check for updates', error);
      showToast(uk.settings.updateFailed);
    } finally {
      setChecking(false);
    }
  }

  return (
    <Section id="settings-about" title={uk.settings.about}>
      <div className={styles.about}>
        <p className={styles.version}>
          {fillTemplate(uk.settings.version, { version: __APP_VERSION__ })}
        </p>
        {uk.disclaimer.paragraphs.map((text) => (
          <p key={text} className={styles.aboutText}>
            {text}
          </p>
        ))}
        <h3 className={styles.aboutHeading}>{uk.settings.privacyTitle}</h3>
        <p className={styles.aboutText}>{uk.settings.privacyText}</p>
      </div>
      <div className={`${styles.group} ${styles.spaced}`}>
        <a className={styles.action} href={REPOSITORY_URL} target="_blank" rel="noopener">
          {uk.settings.repository}
        </a>
        <a className={styles.action} href={LICENSES_URL} target="_blank" rel="noopener">
          {uk.settings.licenses}
        </a>
        <button
          type="button"
          className={styles.action}
          disabled={checking}
          onClick={() => void check()}
        >
          {checking ? uk.settings.checking : uk.settings.checkUpdate}
        </button>
      </div>
    </Section>
  );
}
