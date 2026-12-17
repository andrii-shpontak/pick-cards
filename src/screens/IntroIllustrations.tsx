import type { ReactNode } from 'react';

function Frame({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 200 140"
      width="200"
      height="140"
      fill="none"
      stroke="#fff"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

function Cards() {
  return (
    <Frame>
      <rect
        x="40"
        y="30"
        width="110"
        height="70"
        rx="10"
        transform="rotate(-10 95 65)"
        opacity="0.55"
      />
      <rect x="56" y="38" width="110" height="70" rx="10" fill="#ff6b35" />
      <path d="M72 58h34M72 72h20" />
      <path d="M128 80v14M137 80v14M146 80v14" strokeWidth="4" />
    </Frame>
  );
}

function Phone() {
  return (
    <Frame>
      <rect x="66" y="12" width="68" height="116" rx="14" />
      <path d="M92 24h16" />
      <path d="M86 78v-8a14 14 0 0 1 28 0v8" />
      <rect x="82" y="78" width="36" height="26" rx="6" fill="#fff" />
    </Frame>
  );
}

function Home() {
  return (
    <Frame>
      <rect x="66" y="12" width="68" height="116" rx="14" />
      <rect x="78" y="30" width="16" height="16" rx="4" opacity="0.55" />
      <rect x="106" y="30" width="16" height="16" rx="4" opacity="0.55" />
      <rect x="78" y="58" width="16" height="16" rx="4" opacity="0.55" />
      <rect x="106" y="58" width="16" height="16" rx="4" fill="#fff" />
      <path d="M100 112v-14M93 105h14" strokeWidth="4" />
    </Frame>
  );
}

function Backup() {
  return (
    <Frame>
      <path d="M68 20h46l20 20v80a4 4 0 0 1-4 4H68a4 4 0 0 1-4-4V24a4 4 0 0 1 4-4z" />
      <path d="M114 20v20h20" />
      <path d="M99 62v34M84 82l15 15 15-15" />
    </Frame>
  );
}

function Heart() {
  return (
    <Frame>
      <path d="M100 118S46 84 46 50a27 27 0 0 1 54-6 27 27 0 0 1 54 6c0 34-54 68-54 68z" />
    </Frame>
  );
}

const ILLUSTRATIONS = [Cards, Phone, Home, Backup, Heart];

export function IntroIllustration({ index }: { index: number }) {
  const Illustration = ILLUSTRATIONS[index] ?? Cards;
  return <Illustration />;
}
