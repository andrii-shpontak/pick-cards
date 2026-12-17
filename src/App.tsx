import { useEffect } from 'react';
import { Home } from './screens/Home';
import { ToastHost } from './components/ToastHost';
import { UpdateToast } from './components/UpdateToast';
import { uk } from './i18n/uk';
import { setTheme } from './lib/theme';
import { useAppState } from './state/store';

export function App() {
  const { status, settings } = useAppState();

  useEffect(() => {
    setTheme(settings.theme);
  }, [settings.theme]);

  if (status === 'loading') return null;
  if (status === 'error') return <main role="alert">{uk.errors.loadFailed}</main>;

  return (
    <>
      <Home />
      <ToastHost />
      <UpdateToast />
    </>
  );
}
