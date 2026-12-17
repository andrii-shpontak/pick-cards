import { useSyncExternalStore } from 'react';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: number;
  message: string;
  action?: ToastAction;
}

export interface ToastOptions {
  action?: ToastAction;
  durationMs?: number;
}

const DEFAULT_DURATION_MS = 4000;

let toasts: readonly ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function dismissToast(id: number): void {
  toasts = toasts.filter((toast) => toast.id !== id);
  emit();
}

export function dismissAllToasts(): void {
  toasts = [];
  emit();
}

export function showToast(message: string, options: ToastOptions = {}): number {
  const id = nextId++;
  toasts = [...toasts, { id, message, action: options.action }];
  emit();
  window.setTimeout(() => dismissToast(id), options.durationMs ?? DEFAULT_DURATION_MS);
  return id;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): readonly ToastItem[] {
  return toasts;
}

export function useToasts(): readonly ToastItem[] {
  return useSyncExternalStore(subscribe, getSnapshot);
}
