"use client";

import { useState, type FormEvent } from "react";
import { useWording } from "@/components/wording/WordingProvider";
import { FormatDecimal } from "@/lib/format";
import {
  projectSettingLimits,
  type FrameOutlineFeature,
  type ProjectChanges,
} from "@/types/api";

/**
 * Padding around the route. Mount with `key={project.updatedAt}` so the draft
 * resets after a save (no effects needed).
 */
export function AreaForm({
  paddingPct,
  frameOutline,
  saving,
  onSave,
}: {
  paddingPct: number;
  frameOutline: FrameOutlineFeature;
  saving: boolean;
  onSave: (changes: ProjectChanges) => void;
}) {
  const { T, language } = useWording();
  const [draftPadding, setDraftPadding] = useState(paddingPct);
  const { widthMeters, heightMeters } = frameOutline.properties;

  /**
   * Save the padding.
   */
  function HandleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave({ area: { paddingPct: draftPadding } });
  }

  return (
    <form onSubmit={HandleSubmit} className="flex flex-wrap items-end gap-4">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">{T("area.padding")}</span>
        <span className="flex items-center gap-3">
          <input
            type="range"
            min={projectSettingLimits.minPaddingPct}
            max={projectSettingLimits.maxPaddingPct}
            step={1}
            value={draftPadding}
            onChange={(event) => setDraftPadding(Number(event.target.value))}
            disabled={saving}
          />
          <input
            type="number"
            min={projectSettingLimits.minPaddingPct}
            max={projectSettingLimits.maxPaddingPct}
            step={1}
            value={draftPadding}
            onChange={(event) => setDraftPadding(Number(event.target.value))}
            disabled={saving}
            className="w-20 rounded border border-zinc-300 px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900"
          />
        </span>
      </label>

      <button
        type="submit"
        disabled={saving || draftPadding === paddingPct}
        className="rounded border border-zinc-400 px-4 py-2 hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
      >
        {saving ? T("settings.saving") : T("settings.apply")}
      </button>

      <p className="text-sm text-zinc-500">
        {T("area.size")}: {FormatDecimal(widthMeters / 1000, language, 2)} ×{" "}
        {FormatDecimal(heightMeters / 1000, language, 2)} {T("unit.km")}
      </p>
    </form>
  );
}
