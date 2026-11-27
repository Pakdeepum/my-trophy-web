'use client';

import { useWording } from '@/components/wording/WordingProvider';

/**
 * Spinner with the "loading" wording.
 */
export function LoadingIndicator() {
  const { T } = useWording();

  return (
    <div className="flex items-center gap-3 p-4 text-zinc-500" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-700" />
      <span>{T('common.loading')}</span>
    </div>
  );
}
