import { showToast } from '../../components/toastStore';
import { uk } from '../../i18n/uk';
import { detectFromImage, type ScanResult } from './detector';

export async function readPhoto(file: Blob): Promise<ScanResult | null> {
  try {
    const result = await detectFromImage(file);
    if (!result) showToast(uk.form.photoNotFound);
    return result;
  } catch {
    showToast(uk.form.photoFailed);
    return null;
  }
}
