import { useRegisterSW } from 'virtual:pwa-register/react';
import { useT } from '../i18n';
import { rememberRegistration } from '../lib/updates';
import { Toast } from './Toast';
import styles from './Toast.module.css';

export function UpdateToast() {
  const t = useT();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, registration) => rememberRegistration(registration),
  });

  if (!needRefresh) return null;
  return (
    <div className={styles.stack}>
      <Toast
        message={t.update.available}
        action={{ label: t.update.refresh, onClick: () => void updateServiceWorker(true) }}
        closeLabel={t.update.close}
        onClose={() => setNeedRefresh(false)}
      />
    </div>
  );
}
