'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { GetWordings } from '@/lib/apiClient';
import {
  GetLanguageSnapshot,
  GetServerLanguageSnapshot,
  SaveLanguage,
  SubscribeLanguage,
} from '@/lib/languageStore';
import type { Language, WordingMap } from '@/types/api';

/**
 * Value of the wording context.
 */
export interface WordingContextValue {
  language: Language;
  SetLanguage: (language: Language) => void;
  T: (key: string) => string;
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; wordings: WordingMap };

const WordingContext = createContext<WordingContextValue | null>(null);

/**
 * Loads UI wordings once from the gateway and provides `T(key)` and the
 * current language (th by default, saved in localStorage).
 * The failure screen is the only hard-coded UI text, because no wordings exist yet.
 */
export function WordingProvider({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore(
    SubscribeLanguage,
    GetLanguageSnapshot,
    GetServerLanguageSnapshot,
  );
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);

  // Fetch wordings; state is set only in promise callbacks
  useEffect(() => {
    let cancelled = false;

    GetWordings().then(
      (wordings) => {
        if (!cancelled) {
          setLoadState({ status: 'ready', wordings });
        }
      },
      () => {
        if (!cancelled) {
          setLoadState({ status: 'error' });
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // Keep <html lang> in sync with the chosen language
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const T = useCallback(
    (key: string): string => {
      if (loadState.status !== 'ready') {
        return '';
      }

      const text = loadState.wordings[key]?.[language];

      if (text === undefined && process.env.NODE_ENV !== 'production') {
        console.warn(`Missing wording key: ${key} (${language})`);
      }

      return text ?? key;
    },
    [loadState, language],
  );

  const value = useMemo<WordingContextValue>(
    () => ({ language, SetLanguage: SaveLanguage, T }),
    [language, T],
  );

  /**
   * Retry loading wordings after a failure.
   */
  function HandleRetry() {
    setLoadState({ status: 'loading' });
    setReloadKey((key) => key + 1);
  }

  // Children always render (Next validates every segment) but stay hidden until wordings load
  return (
    <WordingContext.Provider value={value}>
      {loadState.status === 'loading' && (
        <div className="flex flex-1 items-center justify-center p-8" aria-busy="true">
          <span className="h-8 w-8 animate-spin rounded-full border-4 border-zinc-300 border-t-zinc-700" />
        </div>
      )}

      {loadState.status === 'error' && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
          <p>โหลดข้อความไม่สำเร็จ / Could not load text</p>
          <button
            type="button"
            onClick={HandleRetry}
            className="rounded border border-zinc-400 px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            ลองอีกครั้ง / Try again
          </button>
        </div>
      )}

      <div hidden={loadState.status !== 'ready'} className="flex flex-1 flex-col">
        {children}
      </div>
    </WordingContext.Provider>
  );
}

/**
 * Access the wording context. Must be used inside WordingProvider.
 */
export function useWording(): WordingContextValue {
  const context = useContext(WordingContext);

  if (!context) {
    throw new Error('useWording must be used inside WordingProvider');
  }

  return context;
}
