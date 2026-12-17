import type { ThemeSetting } from '../model/types';

const THEME_COLORS = { light: '#F5F5F7', dark: '#121214' } as const;

let current: ThemeSetting = 'system';

function resolve(setting: ThemeSetting, systemDark: boolean): 'light' | 'dark' {
  if (setting === 'system') return systemDark ? 'dark' : 'light';
  return setting;
}

function apply(): void {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const resolved = resolve(current, media.matches);
  document.documentElement.dataset.theme = resolved;
  // The in-app theme can differ from the OS one, so the media-bound tags must stop deciding.
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute('content', THEME_COLORS[resolved]);
    meta.removeAttribute('media');
  });
}

export function setTheme(setting: ThemeSetting): void {
  current = setting;
  apply();
}

export function initTheme(): void {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply);
  apply();
}
