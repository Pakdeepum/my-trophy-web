"use client";

import { useState, type FormEvent } from "react";
import { useWording } from "@/components/wording/WordingProvider";
import { GetPlateFileUrl } from "@/lib/apiClient";
import {
  plateCharacters,
  projectSettingLimits,
  type ProjectChanges,
  type ProjectView,
} from "@/types/api";

// Wording key of each line label (line 1 is the inner one, next to the terrain)
const lineLabelKeys = ["plate.line1", "plate.line2"];

/**
 * Characters of a line the plate cannot print, each once, in typed order.
 */
function BadCharacters(line: string): string[] {
  return [...new Set(Array.from(line).filter((character) => !plateCharacters.includes(character)))];
}

/**
 * Drop empty lines at the end (the backend does the same), so a blank
 * second line is not a line.
 */
function TrimEmptyEnd(lines: string[]): string[] {
  const kept = [...lines];

  while (kept.length > 0 && kept[kept.length - 1] === "") {
    kept.pop();
  }

  return kept;
}

/**
 * Nameplate text: one input per line of the current size (1 at 100 mm, 2 at
 * 150 and 200 mm), each with a counter against the backend limit
 * (`project.plateLimits`). Text over a limit or with a character the plate
 * cannot print cannot be saved. Saved text that a shape or size change no
 * longer fits stays, marked until it is edited (`project.plateFits`).
 * The plate files (3MF, STL) of the saved text can be downloaded while it
 * has text that fits; they do not need a model.
 * Mount with `key={plate-${project.updatedAt}}` so the draft resets after a save.
 */
export function PlateForm({
  project,
  saving,
  onSave,
}: {
  project: ProjectView;
  saving: boolean;
  onSave: (changes: ProjectChanges) => void;
}) {
  const { T } = useWording();
  const limits = project.plateLimits;

  // A saved second line stays editable after a change to 100 mm, so it can be cleared
  const inputCount = Math.min(
    projectSettingLimits.maxPlateLines,
    Math.max(limits.length, project.plate.lines.length),
  );
  const [lines, setLines] = useState<string[]>(() =>
    Array.from({ length: inputCount }, (_, index) => project.plate.lines[index] ?? ""),
  );
  const rows = lines.map((line, index) => {
    const length = Array.from(line).length;
    const limit = limits[index] ?? 0;

    return { line, length, limit, tooLong: length > limit, badCharacters: BadCharacters(line) };
  });
  const invalid = rows.some((row) => row.tooLong || row.badCharacters.length > 0);
  const changed = JSON.stringify(TrimEmptyEnd(lines)) !== JSON.stringify(project.plate.lines);
  const ring = project.frame.shape === "circle" || project.frame.shape === "ellipse";

  // The plate files follow the saved text, not the draft
  const hasPlate = project.plateFits && project.plate.lines.some((line) => line.trim() !== "");

  /**
   * Change the draft text of one line.
   */
  function SetLine(index: number, value: string) {
    setLines((current) => current.map((line, at) => (at === index ? value : line)));
  }

  /**
   * Save the lines.
   */
  function HandleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave({ plate: { lines: TrimEmptyEnd(lines) } });
  }

  return (
    <form onSubmit={HandleSubmit} className="flex flex-col gap-3">
      {!project.plateFits && <p className="text-sm text-red-600">{T("plate.overLimit")}</p>}

      {rows.map((row, index) => (
        <label key={index} className="flex flex-col gap-1 text-sm">
          <span className="flex justify-between gap-2">
            <span>{T(lineLabelKeys[index])}</span>
            <span className={row.tooLong ? "text-red-600" : "text-zinc-500"}>
              {row.length} / {row.limit}
            </span>
          </span>
          <input
            type="text"
            value={row.line}
            maxLength={projectSettingLimits.maxPlateLineChars}
            onChange={(event) => SetLine(index, event.target.value)}
            disabled={saving}
            className="rounded border border-zinc-300 px-3 py-2 font-mono dark:border-zinc-700 dark:bg-zinc-900"
          />
          {index >= limits.length && <span className="text-red-600">{T("plate.lineNotOnSize")}</span>}
          {index < limits.length && row.tooLong && (
            <span className="text-red-600">{T("plate.tooLong")}</span>
          )}
          {row.badCharacters.length > 0 && (
            <span className="text-red-600">
              {T("plate.badCharacters")}: {row.badCharacters.join(" ")}
            </span>
          )}
        </label>
      ))}

      <p className="text-sm text-zinc-500">{T(ring ? "plate.placeRing" : "plate.placeEdge")}</p>
      <p className="text-sm text-zinc-500">{T("plate.hint")}</p>

      <button
        type="submit"
        disabled={saving || !changed || invalid}
        className="self-start rounded border border-zinc-400 px-4 py-2 hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
      >
        {saving ? T("settings.saving") : T("settings.apply")}
      </button>

      {hasPlate && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-3">
            <a
              href={GetPlateFileUrl(project.id, "plate.3mf")}
              download
              className="rounded bg-zinc-900 px-4 py-2 text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              {T("plate.download3mf")}
            </a>
            <a
              href={GetPlateFileUrl(project.id, "plate.stl")}
              download
              className="rounded border border-zinc-400 px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              {T("plate.downloadStl")}
            </a>
          </div>
          <p className="text-sm text-zinc-500">{T("plate.downloadHint")}</p>
        </div>
      )}
    </form>
  );
}
