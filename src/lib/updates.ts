let registration: ServiceWorkerRegistration | undefined;

export function rememberRegistration(next: ServiceWorkerRegistration | undefined): void {
  registration = next;
}

export type UpdateCheck = 'latest' | 'found' | 'unavailable';

export async function checkForUpdate(): Promise<UpdateCheck> {
  if (!registration) return 'unavailable';
  await registration.update();
  // The waiting worker, once installed, raises the existing update toast.
  return registration.installing || registration.waiting ? 'found' : 'latest';
}
