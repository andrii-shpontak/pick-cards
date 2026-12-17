import { lazy, Suspense, useEffect } from 'react';
import { CardForm } from './screens/CardForm';
import { CardView } from './screens/CardView';
import { Home } from './screens/Home';
import { ImportCard } from './screens/ImportCard';
import { Settings } from './screens/Settings';
import { navigate, useRoute } from './router';
import { ToastHost } from './components/ToastHost';
import { UpdateToast } from './components/UpdateToast';
import { uk } from './i18n/uk';
import { setTheme } from './lib/theme';
import { useAppState, useCard } from './state/store';

const Scanner = lazy(() => import('./screens/Scanner').then((m) => ({ default: m.Scanner })));

function EditCard({ id }: { id: string }) {
  const card = useCard(id);
  const missing = card === undefined;
  useEffect(() => {
    if (missing) navigate('/', { replace: true });
  }, [missing]);
  return card ? <CardForm key={card.id} initial={card} /> : null;
}

function Routes() {
  const { segments, query } = useRoute();
  switch (segments[0]) {
    case 'settings':
      return <Settings />;
    case 'scan':
      return (
        <Suspense fallback={null}>
          <Scanner />
        </Suspense>
      );
    case 'import':
      return <ImportCard param={query.c ?? ''} />;
    case 'add':
      return <CardForm />;
    case 'card': {
      const id = segments[1];
      if (!id) return <Home />;
      return segments[2] === 'edit' ? <EditCard id={id} /> : <CardView id={id} />;
    }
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
