'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ErrorNotice } from '@/components/common/ErrorNotice';
import { LoadingIndicator } from '@/components/common/LoadingIndicator';
import { useWording } from '@/components/wording/WordingProvider';
import { ListProjects } from '@/lib/apiClient';
import { GetErrorWordingKey } from '@/lib/errorWording';
import { FormatCount, FormatDateTime, FormatDistanceKm } from '@/lib/format';
import type { ProjectView } from '@/types/api';

type ListState =
  | { status: 'loading' }
  | { status: 'error'; errorKey: string }
  | { status: 'ready'; projects: ProjectView[] };

/**
 * List of projects, newest first. Refetches whenever the page is shown again.
 */
export function ProjectList() {
  const { T, language } = useWording();
  const [listState, setListState] = useState<ListState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);

  // Fetch projects; state is set only in promise callbacks
  useEffect(() => {
    let cancelled = false;

    ListProjects().then(
      (projects) => {
        if (!cancelled) {
          setListState({ status: 'ready', projects });
        }
      },
      (error: unknown) => {
        if (!cancelled) {
          setListState({ status: 'error', errorKey: GetErrorWordingKey(error) });
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  /**
   * Load the list again after an error.
   */
  function HandleRetry() {
    setListState({ status: 'loading' });
    setReloadKey((key) => key + 1);
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{T('home.projects.title')}</h2>

      {listState.status === 'loading' && <LoadingIndicator />}

      {listState.status === 'error' && (
        <ErrorNotice wordingKey={listState.errorKey} onRetry={HandleRetry} />
      )}

      {listState.status === 'ready' && listState.projects.length === 0 && (
        <p className="text-zinc-500">{T('home.projects.empty')}</p>
      )}

      {listState.status === 'ready' && listState.projects.length > 0 && (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {listState.projects.map((project) => (
            <li key={project.id}>
              <Link
                href={`/projects/${project.id}`}
                className="flex flex-wrap items-baseline justify-between gap-2 p-3 hover:bg-zinc-50 dark:hover:bg-zinc-900"
              >
                <span className="font-medium">{project.name}</span>
                <span className="flex flex-wrap gap-4 text-sm text-zinc-500">
                  <span>
                    {T('project.distance')}{' '}
                    {FormatDistanceKm(project.routeSummary.distanceMeters, language)}{' '}
                    {T('unit.km')}
                  </span>
                  <span>
                    {T('project.points')} {FormatCount(project.routeSummary.pointCount, language)}
                  </span>
                  <span>
                    {T('project.createdAt')} {FormatDateTime(project.createdAt, language)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
