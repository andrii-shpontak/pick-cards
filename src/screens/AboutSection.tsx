import { useState } from 'react';
import { showToast } from '../components/toastStore';
import { useT } from '../i18n';
import { fillTemplate } from '../lib/template';
import { checkForUpdate } from '../lib/updates';
import { Section } from './SettingsSection';
import styles from './Settings.module.css';

const REPOSITORY_URL = 'https://github.com/andrii-shpontak/pick-cards';

const LICENSES_URL = `${import.meta.env.BASE_URL}THIRD_PARTY_LICENSES.txt`;

export function AboutSection() {
  const t = useT();
  const [checking, setChecking] = useState(false);

  async function check(): Promise<void> {
    setChecking(true);
    try {
      const outcome = await checkForUpdate();
      showToast(
        {
          latest: t.settings.upToDate,
          found: t.settings.updateFound,
          unavailable: t.settings.updateUnavailable,
        }[outcome],
      );
    } catch (error) {
      console.error('Failed to check for updates', error);
      showToast(t.settings.updateFailed);
    } finally {
      setChecking(false);
    }
  }

  return (
    <Section id="settings-about" title={t.settings.about}>
      <div className={styles.about}>
        <p className={styles.version}>
          {fillTemplate(t.settings.version, { version: __APP_VERSION__ })}
        </p>
        {t.disclaimer.paragraphs.map((text) => (
          <p key={text} className={styles.aboutText}>
            {text}
          </p>
        ))}
        <h3 className={styles.aboutHeading}>{t.settings.privacyTitle}</h3>
        <p className={styles.aboutText}>{t.settings.privacyText}</p>
      </div>
      <div className={`${styles.group} ${styles.spaced}`}>
        <a className={styles.action} href={REPOSITORY_URL} target="_blank" rel="noopener">
          {t.settings.repository}
        </a>
        <a className={styles.action} href={LICENSES_URL} target="_blank" rel="noopener">
          {t.settings.licenses}
        </a>
        <button
          type="button"
          className={styles.action}
          disabled={checking}
          onClick={() => void check()}
        >
          {checking ? t.settings.checking : t.settings.checkUpdate}
        </button>
      </div>
    </Section>
  );
}
