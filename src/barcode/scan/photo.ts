import { showToast } from '../../components/toastStore';
import { getT } from '../../i18n';
import { detectFromImage, type ScanResult } from './detector';

export async function readPhoto(file: Blob): Promise<ScanResult | null> {
  try {
    const result = await detectFromImage(file);
    if (!result) showToast(getT().form.photoNotFound);
    return result;
  } catch {
    showToast(getT().form.photoFailed);
    return null;
  }
}
