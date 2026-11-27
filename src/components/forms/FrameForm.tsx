"use client";

import { useState, type FormEvent } from "react";
import { useWording } from "@/components/wording/WordingProvider";
import {
  frameShapes,
  frameSizesMm,
  projectSettingLimits,
  type ExaggerationMode,
  type FrameShape,
  type FrameSizeMm,
  type ProjectChanges,
  type ProjectView,
} from "@/types/api";

/**
 * Frame shape, piece size and vertical exaggeration. Mount with
 * `key={project.updatedAt}` so the draft resets after a save (no effects needed).
 */
export function FrameForm({
  project,
  saving,
  onSave,
}: {
  project: ProjectView;
  saving: boolean;
  onSave: (changes: ProjectChanges) => void;
}) {
  const { T } = useWording();
  const [shape, setShape] = useState<FrameShape>(project.frame.shape);
  const [sizeMm, setSizeMm] = useState<FrameSizeMm>(project.frame.sizeMm);
  const [mode, setMode] = useState<ExaggerationMode>(project.terrain.exaggerationMode);
  const [exaggeration, setExaggeration] = useState(project.terrain.exaggeration);
  const exaggerationValid =
    Number.isFinite(exaggeration) &&
    exaggeration >= projectSettingLimits.minExaggeration &&
    exaggeration <= projectSettingLimits.maxExaggeration;

  /**
   * Save the frame and exaggeration settings.
   */
  function HandleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave({
      frame: { shape, sizeMm },
      terrain:
        mode === "manual"
          ? { exaggerationMode: mode, exaggeration: Math.round(exaggeration * 100) / 100 }
          : { exaggerationMode: mode },
    });
  }

  return (
    <form onSubmit={HandleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-6">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">{T("frame.shape")}</span>
          <select
            value={shape}
            onChange={(event) => setShape(event.target.value as FrameShape)}
            disabled={saving}
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
          >
            {frameShapes.map((option) => (
              <option key={option} value={option}>
                {T(`frame.shape.${option}`)}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">{T("frame.size")}</span>
          <select
            value={sizeMm}
            onChange={(event) => setSizeMm(Number(event.target.value) as FrameSizeMm)}
            disabled={saving}
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
          >
            {frameSizesMm.map((option) => (
              <option key={option} value={option}>
                {option} {T("unit.mm")}
              </option>
            ))}
          </select>
        </label>
      </div>

      <fieldset className="flex flex-col gap-2" disabled={saving}>
        <legend className="text-sm font-medium">{T("frame.exaggeration")}</legend>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="exaggerationMode"
            checked={mode === "auto"}
            onChange={() => setMode("auto")}
          />
          {T("frame.exaggeration.auto")}
        </label>
        <label className="flex flex-wrap items-center gap-2">
          <input
            type="radio"
            name="exaggerationMode"
            checked={mode === "manual"}
            onChange={() => setMode("manual")}
          />
          {T("frame.exaggeration.manual")}
          <span className="text-sm text-zinc-500">{T("frame.exaggeration.value")}</span>
          <input
            type="number"
            min={projectSettingLimits.minExaggeration}
            max={projectSettingLimits.maxExaggeration}
            step={0.1}
            value={exaggeration}
            onChange={(event) => setExaggeration(Number(event.target.value))}
            disabled={mode !== "manual"}
            className="w-24 rounded border border-zinc-300 px-2 py-1 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
      </fieldset>

      <button
        type="submit"
        disabled={saving || (mode === "manual" && !exaggerationValid)}
        className="self-start rounded border border-zinc-400 px-4 py-2 hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
      >
        {saving ? T("settings.saving") : T("settings.apply")}
      </button>
    </form>
  );
}
