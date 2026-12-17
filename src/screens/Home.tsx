import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { exportToFile } from '../backup/exportFile';
import { CardAvatar, CardFace } from '../components/CardFace';
import { IconButton } from '../components/IconButton';
import {
  CloseIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  StarFilledIcon,
  StarOutlineIcon,
} from '../components/icons';
import { useT } from '../i18n';
import { currentInstallPlatform } from '../lib/platform';
import { navigate } from '../router';
import { filterCards, lastDigits, splitFavorites } from '../state/selectors';
import { toggleFavorite, useCards, useSettings } from '../state/store';
import type { Card } from '../model/types';
import styles from './Home.module.css';
import { useLongPress } from './useLongPress';

const ReorderView = lazy(() => import('./ReorderView'));

const BACKUP_REMINDER_MS = 30 * 24 * 60 * 60 * 1000;

let reminderDismissed = false;

function BackupBanner() {
  const t = useT();
  const { lastBackupAt } = useSettings();
  const [dismissed, setDismissed] = useState(reminderDismissed);
  const [now] = useState(() => Date.now());
  if (dismissed || (lastBackupAt !== undefined && now - lastBackupAt < BACKUP_REMINDER_MS)) {
    return null;
  }
  return (
    <div className={styles.banner} role="status">
      <span className={styles.bannerText}>{t.backup.bannerText}</span>
      <button type="button" className={styles.bannerAction} onClick={() => void exportToFile()}>
        {t.backup.bannerAction}
      </button>
      <IconButton
        label={t.backup.bannerClose}
        onClick={() => {
          reminderDismissed = true;
          setDismissed(true);
        }}
      >
        <CloseIcon size={20} />
      </IconButton>
    </div>
  );
}

let iosHintDismissed = false;

function IosInstallBanner() {
  const t = useT();
  const [platform] = useState(currentInstallPlatform);
  const [dismissed, setDismissed] = useState(iosHintDismissed);
  if (dismissed || platform !== 'ios') return null;
  return (
    <div className={styles.banner} role="status">
      <span className={styles.bannerText}>{t.iosBanner.text}</span>
      <a className={styles.bannerAction} href="#/intro?slide=3">
        {t.iosBanner.action}
      </a>
      <IconButton
        label={t.iosBanner.close}
        onClick={() => {
          iosHintDismissed = true;
          setDismissed(true);
        }}
      >
        <CloseIcon size={20} />
      </IconButton>
    </div>
  );
}

function openCard(id: string): void {
  navigate(`/card/${encodeURIComponent(id)}`);
}

function Tile({ card, onLongPress }: { card: Card; onLongPress: () => void }) {
  const press = useLongPress(onLongPress);
  return (
    <button
      type="button"
      className={styles.tileButton}
      {...press}
      onClick={(event) => press.onClick(event, () => openCard(card.id))}
    >
      <CardFace color={card.color} coverImageId={card.coverImageId} className={styles.tile}>
        <span className={styles.tileStar}>
          <StarFilledIcon size={14} />
        </span>
        <span className={styles.tileName}>{card.name}</span>
        <small className={styles.tileDigits}>•••• {lastDigits(card)}</small>
      </CardFace>
    </button>
  );
}

function Row({ card, onLongPress }: { card: Card; onLongPress: () => void }) {
  const t = useT();
  const press = useLongPress(onLongPress);
  return (
    <li className={styles.item}>
      <button
        type="button"
        className={styles.itemMain}
        {...press}
        onClick={(event) => press.onClick(event, () => openCard(card.id))}
      >
        <CardAvatar name={card.name} color={card.color} coverImageId={card.coverImageId} />
        <span className={styles.itemText}>
          <span className={styles.itemName}>{card.name}</span>
          <small className={styles.itemDigits}>•••• {lastDigits(card)}</small>
        </span>
      </button>
      <IconButton
        label={card.favorite ? t.home.removeFavorite : t.home.addFavorite}
        aria-pressed={card.favorite}
        className={card.favorite ? styles.starOn : undefined}
        onClick={() => void toggleFavorite(card.id)}
      >
        {card.favorite ? <StarFilledIcon size={22} /> : <StarOutlineIcon size={22} />}
      </IconButton>
    </li>
  );
}

function EmptyIllustration() {
  return (
    <svg viewBox="0 0 160 110" width="160" height="110" aria-hidden="true" focusable="false">
      <rect
        x="12"
        y="14"
        width="136"
        height="86"
        rx="12"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="4"
      />
      <path
        d="M30 40h40M30 56h24"
        stroke="var(--accent)"
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.6"
      />
      <path
        d="M104 62v16M112 62v16M120 62v16M128 62v16"
        stroke="var(--accent)"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.6"
      />
    </svg>
  );
}

export function Home() {
  const t = useT();
  const cards = useCards();
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [reordering, setReordering] = useState(false);

  const visible = useMemo(() => filterCards(cards, query), [cards, query]);
  const { tiles, rest } = useMemo(() => splitFavorites(visible), [visible]);

  function closeSearch(): void {
    setSearching(false);
    setQuery('');
  }

  const empty = cards.length === 0;

  function startReorder(): void {
    closeSearch();
    setReordering(true);
  }

  useEffect(() => {
    if (!reordering) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) setReordering(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reordering]);

  return (
    <main className={styles.home}>
      <header className={styles.top}>
        {reordering ? (
          <>
            <h1 className={styles.logo}>
              {t.app.wordmark[0]}
              <b>{t.app.wordmark[1]}</b>
              {t.app.wordmark[2]}
            </h1>
            <button type="button" className={styles.done} onClick={() => setReordering(false)}>
              {t.home.reorderDone}
            </button>
          </>
        ) : searching ? (
          <div className={styles.searchBar}>
            <h1 className={styles.visuallyHidden}>{t.app.name}</h1>
            <SearchIcon size={20} />
            <input
              className={styles.searchInput}
              type="search"
              autoFocus
              value={query}
              placeholder={t.home.searchPlaceholder}
              aria-label={t.home.search}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') closeSearch();
              }}
            />
            <IconButton label={t.home.searchClose} onClick={closeSearch}>
              <CloseIcon size={22} />
            </IconButton>
          </div>
        ) : (
          <>
            <h1 className={styles.logo}>
              {t.app.wordmark[0]}
              <b>{t.app.wordmark[1]}</b>
              {t.app.wordmark[2]}
            </h1>
            <div className={styles.icons}>
              {!empty && (
                <IconButton label={t.home.search} onClick={() => setSearching(true)}>
                  <SearchIcon />
                </IconButton>
              )}
              <IconButton label={t.home.settings} onClick={() => navigate('/settings')}>
                <SettingsIcon />
              </IconButton>
            </div>
          </>
        )}
      </header>

      {!reordering && !searching && <IosInstallBanner />}
      {!empty && !reordering && !searching && <BackupBanner />}

      {empty ? (
        <section className={styles.empty}>
          <EmptyIllustration />
          <h2 className={styles.title}>{t.home.emptyTitle}</h2>
          <p className={styles.text}>{t.home.emptyText}</p>
          <button type="button" className={styles.primary} onClick={() => navigate('/add')}>
            {t.home.emptyAction}
          </button>
        </section>
      ) : visible.length === 0 ? (
        <p className={styles.noResults} role="status">
          {t.home.searchEmpty}
        </p>
      ) : reordering ? (
        <Suspense fallback={null}>
          <ReorderView />
        </Suspense>
      ) : (
        <div className={styles.content}>
          {tiles.length > 0 && (
            <section aria-labelledby="favorites-title">
              <div className={styles.secRow}>
                <h2 id="favorites-title" className={styles.sec}>
                  {t.home.favorites}
                </h2>
                {rest.length === 0 && (
                  <button type="button" className={styles.reorderButton} onClick={startReorder}>
                    {t.home.reorder}
                  </button>
                )}
              </div>
              <div className={styles.grid}>
                {tiles.map((card) => (
                  <Tile key={card.id} card={card} onLongPress={startReorder} />
                ))}
              </div>
            </section>
          )}
          {rest.length > 0 && (
            <section aria-labelledby="all-title">
              <div className={styles.secRow}>
                <h2 id="all-title" className={styles.sec}>
                  {t.home.allCards}
                </h2>
                <button type="button" className={styles.reorderButton} onClick={startReorder}>
                  {t.home.reorder}
                </button>
              </div>
              <ul className={styles.list}>
                {rest.map((card) => (
                  <Row key={card.id} card={card} onLongPress={startReorder} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {!empty && !reordering && (
        <button
          type="button"
          className={styles.fab}
          aria-label={t.home.addCard}
          onClick={() => navigate('/add')}
        >
          <PlusIcon size={30} />
        </button>
      )}
    </main>
  );
}
