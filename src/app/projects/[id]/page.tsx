import { Suspense } from 'react';
import { LoadingIndicator } from '@/components/common/LoadingIndicator';
import { ProjectEditor } from '@/components/editor/ProjectEditor';

/**
 * Project editor page. With cacheComponents, `params` is runtime data and
 * must be read inside <Suspense>.
 */
export default function ProjectPage({ params }: PageProps<'/projects/[id]'>) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8">
      <Suspense fallback={<LoadingIndicator />}>
        {params.then(({ id }) => (
          <ProjectEditor projectId={id} />
        ))}
      </Suspense>
    </main>
  );
}
