import { useRegisterSW } from 'virtual:pwa-register/react';
import { uk } from '../i18n/uk';
import { rememberRegistration } from '../lib/updates';
import { Toast } from './Toast';
import styles from './Toast.module.css';

export function UpdateToast() {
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
        message={uk.update.available}
        action={{ label: uk.update.refresh, onClick: () => void updateServiceWorker(true) }}
        closeLabel={uk.update.close}
        onClose={() => setNeedRefresh(false)}
      />
    </div>
  );
}
