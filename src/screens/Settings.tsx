import type { ReactNode } from 'react';
import { IconButton } from '../components/IconButton';
import { BackIcon } from '../components/icons';
import { uk } from '../i18n/uk';
import type { ThemeSetting } from '../model/types';
import { navigate } from '../router';
import { updateSettings, useSettings } from '../state/store';
import styles from './Settings.module.css';

const THEME_OPTIONS: { value: ThemeSetting; label: string }[] = [
  { value: 'system', label: uk.settings.themeSystem },
  { value: 'light', label: uk.settings.themeLight },
  { value: 'dark', label: uk.settings.themeDark },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id} className={styles.sectionTitle}>
        {title}
      </h2>
      {children}
    </section>
  );
}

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
    </main>
  );
}
