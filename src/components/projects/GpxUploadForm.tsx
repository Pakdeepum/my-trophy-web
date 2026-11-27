'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ErrorNotice } from '@/components/common/ErrorNotice';
import { useWording } from '@/components/wording/WordingProvider';
import { CreateProject } from '@/lib/apiClient';
import { GetErrorWordingKey } from '@/lib/errorWording';
import { gpxUpload } from '@/types/api';

/**
 * Client-side check before upload. Returns a wording key, or null when the file is fine.
 */
function CheckFile(file: File | null): string | null {
  if (!file || !file.name.toLowerCase().endsWith(gpxUpload.extension) || file.size === 0) {
    return 'error.invalidFile';
  }

  if (file.size > gpxUpload.maxBytes) {
    return 'error.fileTooLarge';
  }

  return null;
}

/**
 * Upload a GPX file (plus optional name), then open the new project.
 */
export function GpxUploadForm() {
  const { T } = useWording();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  /**
   * Keep the chosen file and show a client-side error right away.
   */
  function HandleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;

    setFile(selected);
    setErrorKey(selected ? CheckFile(selected) : null);
  }

  /**
   * Upload, reset the form, then navigate to the editor.
   * The form resets before navigation because hidden routes stay mounted.
   */
  async function HandleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const fileError = CheckFile(file);

    if (fileError || !file) {
      setErrorKey(fileError ?? 'error.invalidFile');

      return;
    }

    setSubmitting(true);
    setErrorKey(null);

    try {
      const project = await CreateProject(file, name);

      setFile(null);
      setName('');
      setSubmitting(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      router.push(`/projects/${project.id}`);
    } catch (error) {
      setErrorKey(GetErrorWordingKey(error));
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={HandleSubmit}
      className="flex flex-col gap-4 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
    >
      <h2 className="text-lg font-semibold">{T('home.upload.title')}</h2>

      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">{T('home.upload.file')}</span>
        <input
          ref={fileInputRef}
          type="file"
          accept={gpxUpload.extension}
          onChange={HandleFileChange}
          disabled={submitting}
          className="text-sm file:mr-3 file:rounded file:border file:border-zinc-300 file:bg-zinc-50 file:px-3 file:py-1"
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">{T('home.upload.name')}</span>
        <input
          type="text"
          value={name}
          maxLength={gpxUpload.maxNameLength}
          onChange={(event) => setName(event.target.value)}
          disabled={submitting}
          className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>

      {errorKey && <ErrorNotice wordingKey={errorKey} />}

      <button
        type="submit"
        disabled={submitting || !file}
        className="self-start rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {submitting ? T('home.upload.uploading') : T('home.upload.submit')}
      </button>
    </form>
  );
}
