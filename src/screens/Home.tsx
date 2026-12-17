import { useMemo, useState } from 'react';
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
import { uk } from '../i18n/uk';
import { navigate } from '../router';
import { filterCards, lastDigits, splitFavorites } from '../state/selectors';
import { toggleFavorite, useCards } from '../state/store';
import type { Card } from '../model/types';
import styles from './Home.module.css';

function openCard(id: string): void {
  navigate(`/card/${encodeURIComponent(id)}`);
}

function Tile({ card }: { card: Card }) {
  return (
    <button type="button" className={styles.tileButton} onClick={() => openCard(card.id)}>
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

function Row({ card }: { card: Card }) {
  return (
    <li className={styles.item}>
      <button type="button" className={styles.itemMain} onClick={() => openCard(card.id)}>
        <CardAvatar name={card.name} color={card.color} coverImageId={card.coverImageId} />
        <span className={styles.itemText}>
          <span className={styles.itemName}>{card.name}</span>
          <small className={styles.itemDigits}>•••• {lastDigits(card)}</small>
        </span>
      </button>
      <IconButton
        label={card.favorite ? uk.home.removeFavorite : uk.home.addFavorite}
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
  const cards = useCards();
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');

  const visible = useMemo(() => filterCards(cards, query), [cards, query]);
  const { tiles, rest } = useMemo(() => splitFavorites(visible), [visible]);

  function closeSearch(): void {
    setSearching(false);
    setQuery('');
  }

  const empty = cards.length === 0;

  return (
    <main className={styles.home}>
      <header className={styles.top}>
        {searching ? (
          <div className={styles.searchBar}>
            <SearchIcon size={20} />
            <input
              className={styles.searchInput}
              type="search"
              autoFocus
              value={query}
              placeholder={uk.home.searchPlaceholder}
              aria-label={uk.home.search}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') closeSearch();
              }}
            />
            <IconButton label={uk.home.searchClose} onClick={closeSearch}>
              <CloseIcon size={22} />
            </IconButton>
          </div>
        ) : (
          <>
            <div className={styles.logo}>
              П<b>і</b>к
            </div>
            <div className={styles.icons}>
              {!empty && (
                <IconButton label={uk.home.search} onClick={() => setSearching(true)}>
                  <SearchIcon />
                </IconButton>
              )}
              <IconButton label={uk.home.settings} onClick={() => navigate('/settings')}>
                <SettingsIcon />
              </IconButton>
            </div>
          </>
        )}
      </header>

      {empty ? (
        <section className={styles.empty}>
          <EmptyIllustration />
          <h1 className={styles.title}>{uk.home.emptyTitle}</h1>
          <p className={styles.text}>{uk.home.emptyText}</p>
          <button type="button" className={styles.primary} onClick={() => navigate('/add')}>
            {uk.home.emptyAction}
          </button>
        </section>
      ) : visible.length === 0 ? (
        <p className={styles.noResults} role="status">
          {uk.home.searchEmpty}
        </p>
      ) : (
        <div className={styles.content}>
          {tiles.length > 0 && (
            <section aria-labelledby="favorites-title">
              <h2 id="favorites-title" className={styles.sec}>
                {uk.home.favorites}
              </h2>
              <div className={styles.grid}>
                {tiles.map((card) => (
                  <Tile key={card.id} card={card} />
                ))}
              </div>
            </section>
          )}
          {rest.length > 0 && (
            <section aria-labelledby="all-title">
              <div className={styles.secRow}>
                <h2 id="all-title" className={styles.sec}>
                  {uk.home.allCards}
                </h2>
              </div>
              <ul className={styles.list}>
                {rest.map((card) => (
                  <Row key={card.id} card={card} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {!empty && (
        <button
          type="button"
          className={styles.fab}
          aria-label={uk.home.addCard}
          onClick={() => navigate('/add')}
        >
          <PlusIcon size={30} />
        </button>
      )}
    </main>
  );
}
