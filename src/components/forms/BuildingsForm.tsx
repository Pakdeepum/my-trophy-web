"use client";

import { useState, type FormEvent } from "react";
import { useWording } from "@/components/wording/WordingProvider";
import { WorsensColorLimit } from "@/lib/printColors";
import type { ProjectChanges, ProjectView } from "@/types/api";

/**
 * OSM buildings on/off. Turning buildings on adds the building color to the
 * print, so it cannot be saved when that goes over the color limit. Mount
 * with `key={project.updatedAt}` so the draft resets after a save (no effects
 * needed).
 */
export function BuildingsForm({
  project,
  saving,
  onSave,
}: {
  project: ProjectView;
  saving: boolean;
  onSave: (changes: ProjectChanges) => void;
}) {
  const { T } = useWording();
  const enabled = project.buildings.enabled;
  const [draftEnabled, setDraftEnabled] = useState(enabled);
  const tooManyColors = WorsensColorLimit(project, {
    buildings: { enabled: draftEnabled },
    roads: project.roads,
    colors: project.colors,
  });

  /**
   * Save the toggle.
   */
  function HandleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave({ buildings: { enabled: draftEnabled } });
  }

  return (
    <form onSubmit={HandleSubmit} className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{T("buildings.title")}</h3>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draftEnabled}
            onChange={(event) => setDraftEnabled(event.target.checked)}
            disabled={saving}
          />
          {T("buildings.enabled")}
        </label>
        <button
          type="submit"
          disabled={saving || draftEnabled === enabled || tooManyColors}
          className="rounded border border-zinc-400 px-4 py-2 hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
        >
          {saving ? T("settings.saving") : T("settings.apply")}
        </button>
      </div>
      {tooManyColors && <p className="text-sm text-red-600">{T("buildings.tooManyColors")}</p>}
      <p className="text-sm text-zinc-500">{T("buildings.colorHint")}</p>
    </form>
  );
}
