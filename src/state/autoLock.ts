import { useEffect } from 'react';
import { isPickerSuppressed } from './pickerSuppression';
import { getAppState, lockNow } from './store';

export function useAutoLock(): void {
  useEffect(() => {
    let hiddenAt: number | null = null;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (isPickerSuppressed()) {
          hiddenAt = null;
          return;
        }
        hiddenAt = Date.now();
        const { status, settings } = getAppState();
        if (status === 'ready' && settings.pinLock?.autoLockSeconds === 0) void lockNow();
        return;
      }
      const since = hiddenAt;
      hiddenAt = null;
      const { status, settings } = getAppState();
      if (since === null || status !== 'ready' || !settings.pinLock) return;
      if (Date.now() - since >= settings.pinLock.autoLockSeconds * 1000) void lockNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);
}
