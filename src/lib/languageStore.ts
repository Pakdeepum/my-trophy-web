import { languages, type Language } from '@/types/api';

const storageKey = 'mytrophy.language';
const defaultLanguage: Language = 'th';
const listeners = new Set<() => void>();

// Fallback when localStorage is blocked (private mode, disabled storage)
let memoryLanguage: Language | null = null;

/**
 * True when a value is a supported language.
 */
function IsLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (languages as readonly string[]).includes(value);
}

/**
 * useSyncExternalStore subscribe: language changes in this tab and other tabs.
 */
export function SubscribeLanguage(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === storageKey) {
      listener();
    }
  };

  listeners.add(listener);
  window.addEventListener('storage', onStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * useSyncExternalStore client snapshot: saved language, else default (th).
 */
export function GetLanguageSnapshot(): Language {
  try {
    const stored = window.localStorage.getItem(storageKey);

    if (IsLanguage(stored)) {
      return stored;
    }
  } catch {
    // Storage blocked; use the in-memory value
  }

  return memoryLanguage ?? defaultLanguage;
}

/**
 * useSyncExternalStore server snapshot: always the default language.
 */
export function GetServerLanguageSnapshot(): Language {
  return defaultLanguage;
}

/**
 * Save the language and notify subscribers.
 */
export function SaveLanguage(language: Language): void {
  memoryLanguage = language;

  try {
    window.localStorage.setItem(storageKey, language);
  } catch {
    // Storage blocked; the in-memory value still applies for this tab
  }

  listeners.forEach((listener) => listener());
}
