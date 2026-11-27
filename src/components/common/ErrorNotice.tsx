'use client';

import { useWording } from '@/components/wording/WordingProvider';

/**
 * Error message from a wording key, with an optional retry button.
 */
export function ErrorNotice({
  wordingKey,
  onRetry,
}: {
  wordingKey: string;
  onRetry?: () => void;
}) {
  const { T } = useWording();

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded border border-red-300 bg-red-50 p-3 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
    >
      <span>{T(wordingKey)}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded border border-current px-3 py-1 text-sm"
        >
          {T('common.retry')}
        </button>
      )}
    </div>
  );
}
