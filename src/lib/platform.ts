export interface PlatformEnv {
  userAgent: string;
  maxTouchPoints: number;
  standalone: boolean;
}

export type InstallPlatform = 'standalone' | 'ios' | 'other';

export function isIos({
  userAgent,
  maxTouchPoints,
}: Pick<PlatformEnv, 'userAgent' | 'maxTouchPoints'>) {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  // iPadOS 13+ reports a desktop Mac user agent; only touch support tells it apart.
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

export function installPlatform(env: PlatformEnv): InstallPlatform {
  if (env.standalone) return 'standalone';
  return isIos(env) ? 'ios' : 'other';
}

interface StandaloneNavigator extends Navigator {
  standalone?: boolean;
}

export function currentPlatformEnv(): PlatformEnv {
  const nav: StandaloneNavigator = navigator;
  return {
    userAgent: nav.userAgent,
    maxTouchPoints: nav.maxTouchPoints,
    standalone: window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true,
  };
}

export function currentInstallPlatform(): InstallPlatform {
  return installPlatform(currentPlatformEnv());
}
