'use client';

import Link from 'next/link';
import { LanguageSwitch } from '@/components/wording/LanguageSwitch';
import { useWording } from '@/components/wording/WordingProvider';

/**
 * Top bar: app title (link to the project list), the menu (projects,
 * landmark models) and the language switch.
 */
export function AppHeader() {
  const { T } = useWording();

  return (
    <header className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3">
        <div>
          <Link href="/" className="text-lg font-semibold">
            {T('app.title')}
          </Link>
          <p className="text-sm text-zinc-500">{T('app.tagline')}</p>
        </div>
        <nav className="flex gap-4 text-sm">
          <Link href="/" className="hover:underline">
            {T('nav.projects')}
          </Link>
          <Link href="/landmark-models" className="hover:underline">
            {T('nav.landmarkModels')}
          </Link>
        </nav>
        <LanguageSwitch />
      </div>
    </header>
  );
}
