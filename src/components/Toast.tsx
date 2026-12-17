import type { ToastAction } from './toastStore';
import styles from './Toast.module.css';

interface ToastProps {
  message: string;
  action?: ToastAction;
  closeLabel?: string;
  onClose?: () => void;
}

export function Toast({ message, action, closeLabel, onClose }: ToastProps) {
  return (
    <div className={styles.toast} role="status">
      <span className={styles.message}>{message}</span>
      {action && (
        <button type="button" className={styles.action} onClick={action.onClick}>
          {action.label}
        </button>
      )}
      {onClose && (
        <button type="button" className={styles.close} onClick={onClose} aria-label={closeLabel}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6L6 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      )}
    </div>
  );
}
