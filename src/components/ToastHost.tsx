import { Toast } from './Toast';
import { dismissToast, useToasts } from './toastStore';
import styles from './Toast.module.css';

export function ToastHost() {
  const toasts = useToasts();
  if (toasts.length === 0) return null;
  return (
    <div className={styles.stack}>
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          action={
            toast.action && {
              label: toast.action.label,
              onClick: () => {
                toast.action?.onClick();
                dismissToast(toast.id);
              },
            }
          }
        />
      ))}
    </div>
  );
}
