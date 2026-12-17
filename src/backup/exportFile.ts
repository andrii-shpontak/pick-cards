import { uk } from '../i18n/uk';
import { showToast } from '../components/toastStore';
import { exportBackup, updateSettings } from '../state/store';

export function backupFileName(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `pick-cards-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function download(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// Returns false when the user dismissed the share sheet.
async function deliver(file: File): Promise<boolean> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return true;
    } catch (error) {
      if (isAbort(error)) return false;
    }
  }
  download(file);
  return true;
}

export async function exportToFile(): Promise<void> {
  try {
    const backup = await exportBackup();
    const file = new File([JSON.stringify(backup)], backupFileName(), {
      type: 'application/json',
    });
    if (!(await deliver(file))) return;
    await updateSettings({ lastBackupAt: Date.now() });
    showToast(uk.backup.exported);
  } catch (error) {
    console.error('Failed to export backup', error);
    showToast(uk.backup.exportFailed);
  }
}
