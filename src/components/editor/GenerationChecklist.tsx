"use client";

import { useWording } from "@/components/wording/WordingProvider";
import type { GenerationStepState, GenerationStepStatus } from "@/types/api";

/**
 * Icon of a row: an empty circle while waiting, a spinner while running, a
 * check when done, a cross when failed.
 */
function StatusIcon({ status }: { status: GenerationStepStatus }) {
  if (status === "running") {
    return (
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-700" />
    );
  }

  if (status === "done") {
    return (
      <svg viewBox="0 0 16 16" className="h-4 w-4 text-green-600" aria-hidden="true">
        <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }

  if (status === "failed") {
    return (
      <svg viewBox="0 0 16 16" className="h-4 w-4 text-red-600" aria-hidden="true">
        <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }

  return <span className="h-4 w-4 rounded-full border-2 border-zinc-300" />;
}

/**
 * Checklist of a running generation: one row per step the backend reports
 * (rows of features that are off are not sent), each with its status.
 */
export function GenerationChecklist({ steps }: { steps: GenerationStepState[] }) {
  const { T } = useWording();

  return (
    <ul className="flex flex-col gap-1 text-sm">
      {steps.map((step) => (
        <li
          key={step.name}
          className={`flex items-center gap-2 ${
            step.status === "pending" ? "text-zinc-400" : "text-zinc-700 dark:text-zinc-300"
          }`}
        >
          <span
            className="flex h-4 w-4 items-center justify-center"
            role="img"
            aria-label={T(`generate.stepStatus.${step.status}`)}
          >
            <StatusIcon status={step.status} />
          </span>
          {T(`generate.step.${step.name}`)}
        </li>
      ))}
    </ul>
  );
}
