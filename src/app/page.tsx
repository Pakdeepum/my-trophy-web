import { GpxUploadForm } from '@/components/projects/GpxUploadForm';
import { ProjectList } from '@/components/projects/ProjectList';

/**
 * Home: upload a GPX file and list existing projects.
 */
export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8">
      <GpxUploadForm />
      <ProjectList />
    </main>
  );
}
