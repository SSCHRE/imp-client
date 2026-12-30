import { useSyncExternalStore } from 'react';
import { reducedMotion } from './motion';

export type Theme = 'light' | 'dark';

const storageKey = 'imposter.theme';
const system = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();

function saved(): Theme | null {
  try {
    const value = localStorage.getItem(storageKey);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

let theme: Theme = saved() ?? (system.matches ? 'dark' : 'light');
document.documentElement.dataset.theme = theme;

function apply(next: Theme) {
  theme = next;
  document.documentElement.dataset.theme = next;
  listeners.forEach((listener) => listener());
}

system.addEventListener('change', () => {
  if (!saved()) apply(system.matches ? 'dark' : 'light');
});

export function setTheme(next: Theme) {
  try {
    localStorage.setItem(storageKey, next);
  } catch {
    apply(next);
    return;
  }
  if (document.startViewTransition && !reducedMotion()) document.startViewTransition(() => apply(next));
  else apply(next);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme() {
  return useSyncExternalStore(subscribe, () => theme);
}
