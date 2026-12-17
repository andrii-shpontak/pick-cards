import { lazy, Suspense, useEffect, type ReactNode } from 'react';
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
import { useLanguage, useT } from './i18n';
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
  const t = useT();
  const language = useLanguage();
  const { status, settings } = useAppState();

  useEffect(() => {
    setTheme(settings.theme);
  }, [settings.theme]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const appName = t.app.name;
  useEffect(() => {
    document.title = appName;
    document
      .querySelector('meta[name="apple-mobile-web-app-title"]')
      ?.setAttribute('content', appName);
  }, [appName]);

  useAutoLock();

  const unprotected = status === 'locked' && !settings.pinLock;
  useEffect(() => {
    if (unprotected) void resumeIfUnprotected();
  }, [unprotected]);

  let body: ReactNode = <Routes />;
  if (status === 'loading') body = null;
  else if (status === 'error') body = <main role="alert">{t.errors.loadFailed}</main>;
  else if (status === 'locked') body = <LockScreen />;

  return (
    <>
      {body}
      <ToastHost />
      <UpdateToast />
    </>
  );
}
