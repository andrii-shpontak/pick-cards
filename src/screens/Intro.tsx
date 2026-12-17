import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { FeatherIcon, NoStoreIcon, OfflineIcon, ShareIosIcon } from '../components/icons';
import { uk } from '../i18n/uk';
import { promptInstall, useCanInstall } from '../lib/install';
import { currentInstallPlatform } from '../lib/platform';
import { readPersisted } from '../lib/storage';
import { fillTemplate } from '../lib/template';
import { navigate, useRoute } from '../router';
import { requestPersistentStorage } from '../state/persistence';
import { updateSettings } from '../state/store';
import { IntroIllustration } from './IntroIllustrations';
import { resolveIntroNext } from './introNext';
import styles from './Intro.module.css';

const SLIDE_COUNT = 5;
const SWIPE_MIN_PX = 48;

const PERK_ICONS = [NoStoreIcon, OfflineIcon, FeatherIcon];

function InstallInstructions() {
  const [platform] = useState(currentInstallPlatform);
  const canInstall = useCanInstall();
  const [accepted, setAccepted] = useState(false);

  if (platform === 'standalone' || accepted) {
    return (
      <p className={styles.installBox} role="status">
        {uk.intro.install.installed}
      </p>
    );
  }

  if (platform === 'ios') {
    return (
      <div className={styles.installBox}>
        <p className={styles.iosStep}>
          <ShareIosIcon size={22} />
          <span>{uk.intro.install.iosSteps}</span>
        </p>
        <p className={styles.warning}>{uk.intro.install.iosWarning}</p>
      </div>
    );
  }

  return (
    <div className={styles.installBox}>
      {canInstall ? (
        <button
          type="button"
          className={styles.primary}
          onClick={() =>
            void promptInstall().then((outcome) => {
              if (outcome === 'accepted') setAccepted(true);
            })
          }
        >
          {uk.intro.install.installButton}
        </button>
      ) : (
        <p>{uk.intro.install.menuHint}</p>
      )}
    </div>
  );
}

function InstallSlide() {
  const { install } = uk.intro;
  return (
    <>
      <h1 className={styles.title}>{install.title}</h1>
      {install.paragraphs.map((text) => (
        <p key={text} className={styles.text}>
          {text}
        </p>
      ))}
      <ul className={styles.perks}>
        {install.perks.map((label, i) => {
          const Icon = PERK_ICONS[i] ?? FeatherIcon;
          return (
            <li key={label} className={styles.perk}>
              <span className={styles.perkIcon}>
                <Icon size={22} />
              </span>
              {label}
            </li>
          );
        })}
      </ul>
      <details className={styles.more}>
        <summary>{install.more}</summary>
        <p className={styles.text}>{install.moreText}</p>
      </details>
      <InstallInstructions />
    </>
  );
}

function PersistRequest() {
  const [status, setStatus] = useState<'idle' | 'granted' | 'denied' | 'unsupported'>('idle');

  useEffect(() => {
    let active = true;
    void readPersisted().then((persisted) => {
      if (active && persisted) setStatus('granted');
    });
    return () => {
      active = false;
    };
  }, []);

  const message = {
    granted: uk.settings.storageGranted,
    denied: uk.settings.storageDenied,
    unsupported: uk.settings.storageUnsupported,
  };

  return (
    <>
      {status === 'granted' ? null : (
        <button
          type="button"
          className={styles.secondary}
          onClick={() => void requestPersistentStorage().then(setStatus)}
        >
          {uk.intro.backup.persistButton}
        </button>
      )}
      {status === 'idle' ? null : (
        <p className={styles.result} role="status">
          {message[status]}
        </p>
      )}
    </>
  );
}

function slideBody(index: number) {
  const { intro } = uk;
  switch (index) {
    case 0:
      return (
        <>
          <h1 className={styles.title}>{intro.welcome.title}</h1>
          <p className={styles.text}>{intro.welcome.text}</p>
        </>
      );
    case 1:
      return (
        <>
          <h1 className={styles.title}>{intro.local.title}</h1>
          <p className={styles.text}>{intro.local.text}</p>
        </>
      );
    case 2:
      return <InstallSlide />;
    case 3:
      return (
        <>
          <h1 className={styles.title}>{intro.backup.title}</h1>
          <p className={styles.text}>{intro.backup.text}</p>
          <p className={styles.text}>{intro.backup.persistText}</p>
          <PersistRequest />
        </>
      );
    default:
      return (
        <>
          <h1 className={styles.title}>{uk.disclaimer.title}</h1>
          {uk.disclaimer.paragraphs.map((text) => (
            <p key={text} className={styles.text}>
              {text}
            </p>
          ))}
          <p className={styles.text}>{intro.pinNote}</p>
        </>
      );
  }
}

export function Intro() {
  const { query } = useRoute();
  const [index, setIndex] = useState(() => {
    const requested = Math.trunc(Number(query.slide));
    return requested >= 1 && requested <= SLIDE_COUNT ? requested - 1 : 0;
  });
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const last = index === SLIDE_COUNT - 1;

  async function finish(): Promise<void> {
    await updateSettings({ onboardingDone: true });
    navigate(resolveIntroNext(query.next), { replace: true });
  }

  function go(delta: number): void {
    setIndex((current) => Math.min(SLIDE_COUNT - 1, Math.max(0, current + delta)));
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>): void {
    swipeStart.current = { x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>): void {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    go(dx < 0 ? 1 : -1);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.target instanceof HTMLElement && event.target.closest('summary, input')) return;
    if (event.key === 'ArrowRight') go(1);
    else if (event.key === 'ArrowLeft') go(-1);
  }

  return (
    <main className={styles.intro}>
      <div
        className={styles.viewport}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          swipeStart.current = null;
        }}
        onKeyDown={onKeyDown}
      >
        <div className={styles.track} style={{ transform: `translateX(-${index * 100}%)` }}>
          {Array.from({ length: SLIDE_COUNT }, (_, i) => (
            <section key={i} className={styles.slide} inert={i !== index}>
              <div className={styles.illus}>
                <IntroIllustration index={i} />
              </div>
              {slideBody(i)}
            </section>
          ))}
        </div>
      </div>

      <footer className={styles.footer}>
        <p className={styles.srOnly} role="status">
          {fillTemplate(uk.intro.slideStatus, { current: index + 1, total: SLIDE_COUNT })}
        </p>
        <div className={styles.dots} aria-hidden="true">
          {Array.from({ length: SLIDE_COUNT }, (_, i) => (
            <i key={i} className={i === index ? styles.dotOn : styles.dot} />
          ))}
        </div>
        <div className={styles.buttons}>
          {last ? (
            <button type="button" className={styles.primary} onClick={() => void finish()}>
              {uk.intro.start}
            </button>
          ) : (
            <>
              <button type="button" className={styles.skip} onClick={() => void finish()}>
                {uk.intro.skip}
              </button>
              <button type="button" className={styles.primary} onClick={() => go(1)}>
                {uk.intro.next}
              </button>
            </>
          )}
        </div>
      </footer>
    </main>
  );
}
