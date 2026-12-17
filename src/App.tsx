import { useEffect } from 'react';
import { Home } from './screens/Home';
import { Settings } from './screens/Settings';
import { useRoute } from './router';
import { ToastHost } from './components/ToastHost';
import { UpdateToast } from './components/UpdateToast';
import { uk } from './i18n/uk';
import { setTheme } from './lib/theme';
import { useAppState } from './state/store';

function Routes() {
  const { segments } = useRoute();
  switch (segments[0]) {
    case 'settings':
      return <Settings />;
    default:
      return <Home />;
  }
}

export function App() {
  const { status, settings } = useAppState();

  useEffect(() => {
    setTheme(settings.theme);
  }, [settings.theme]);

  if (status === 'loading') return null;
  if (status === 'error') return <main role="alert">{uk.errors.loadFailed}</main>;

  return (
    <>
      <Routes />
      <ToastHost />
      <UpdateToast />
    </>
  );
}
