import { lazy, Suspense, useEffect } from 'react';
import { CardForm } from './screens/CardForm';
import { CardView } from './screens/CardView';
import { Home } from './screens/Home';
import { ImportCard } from './screens/ImportCard';
import { Intro } from './screens/Intro';
import { LockScreen } from './screens/LockScreen';
import { Settings } from './screens/Settings';
import { navigate, useRoute } from './router';
import { ToastHost } from './components/ToastHost';
import { UpdateToast } from './components/UpdateToast';
import { uk } from './i18n/uk';
import { setTheme } from './lib/theme';
import { useAutoLock } from './state/autoLock';
import { resumeIfUnprotected, useAppState, useCard, useSettings } from './state/store';

const Scanner = lazy(() => import('./screens/Scanner').then((m) => ({ default: m.Scanner })));

function EditCard({ id }: { id: string }) {
  const card = useCard(id);
  const missing = card === undefined;
  useEffect(() => {
    if (missing) navigate('/', { replace: true });
  }, [missing]);
  return card ? <CardForm key={card.id} initial={card} /> : null;
}

function HomeGate() {
  const { onboardingDone } = useSettings();
  return onboardingDone ? <Home /> : <Intro />;
}

function Routes() {
  const { segments, query } = useRoute();
  switch (segments[0]) {
    case 'intro':
      return <Intro />;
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
      if (!id) return <HomeGate />;
      return segments[2] === 'edit' ? <EditCard id={id} /> : <CardView id={id} />;
    }
    default:
      return <HomeGate />;
  }
}

export function App() {
  const { status, settings } = useAppState();

  useEffect(() => {
    setTheme(settings.theme);
  }, [settings.theme]);

  useAutoLock();

  const unprotected = status === 'locked' && !settings.pinLock;
  useEffect(() => {
    if (unprotected) void resumeIfUnprotected();
  }, [unprotected]);

  if (status === 'loading') return null;
  if (status === 'error') return <main role="alert">{uk.errors.loadFailed}</main>;

  if (status === 'locked')
    return (
      <>
        <LockScreen />
        <ToastHost />
      </>
    );

  return (
    <>
      <Routes />
      <ToastHost />
      <UpdateToast />
    </>
  );
}
