'use client';

import { useWording } from '@/components/wording/WordingProvider';
import { languages } from '@/types/api';

/**
 * TH / EN toggle buttons.
 */
export function LanguageSwitch() {
  const { language, SetLanguage, T } = useWording();

  return (
    <div role="group" aria-label={T('language.label')} className="flex gap-1">
      {languages.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={language === option}
          title={T(`language.${option}`)}
          onClick={() => SetLanguage(option)}
          className={`rounded px-2 py-1 text-sm font-medium uppercase ${
            language === option
              ? 'bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900'
              : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
          }`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
