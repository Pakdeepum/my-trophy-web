"use client";

import { useState, type FormEvent } from "react";
import { useWording } from "@/components/wording/WordingProvider";
import { WorsensColorLimit } from "@/lib/printColors";
import {
  buildingModes,
  nozzleSizesMm,
  type BuildingMode,
  type NozzleMm,
  type ProjectChanges,
  type ProjectView,
} from "@/types/api";

/**
 * Wording key of each building mode.
 */
const modeWordingKeys: Record<BuildingMode, string> = {
  landmarks: "buildings.mode.landmarks",
  cityBlocks: "buildings.mode.blocks",
};

/**
 * OSM buildings on/off, the building mode (landmarks or city blocks) and the
 * nozzle size, which sets the narrowest buildings and landmark model parts.
 * Turning buildings on adds the building color to the print, so it cannot be
 * saved when that goes over the color limit. Mount with
 * `key={project.updatedAt}` so the draft resets after a save (no effects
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
  const mode = project.buildings.mode;
  const nozzleMm = project.print.nozzleMm;
  const [draftEnabled, setDraftEnabled] = useState(enabled);
  const [draftMode, setDraftMode] = useState<BuildingMode>(mode);
  const [draftNozzle, setDraftNozzle] = useState<NozzleMm>(nozzleMm);
  const changed = draftEnabled !== enabled || draftMode !== mode || draftNozzle !== nozzleMm;
  const tooManyColors = WorsensColorLimit(project, {
    buildings: { enabled: draftEnabled },
    roads: project.roads,
    colors: project.colors,
  });

  /**
   * Save the toggle, the mode and the nozzle.
   */
  function HandleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave({
      buildings: { enabled: draftEnabled, mode: draftMode },
      print: { nozzleMm: draftNozzle },
    });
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
          disabled={saving || !changed || tooManyColors}
          className="rounded border border-zinc-400 px-4 py-2 hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
        >
          {saving ? T("settings.saving") : T("settings.apply")}
        </button>
      </div>
      <fieldset className="flex flex-col gap-1 text-sm" disabled={saving}>
        <legend className="mb-1">{T("buildings.mode")}</legend>
        {buildingModes.map((option) => (
          <label key={option} className="flex items-center gap-2">
            <input
              type="radio"
              name="buildings-mode"
              value={option}
              checked={draftMode === option}
              onChange={() => setDraftMode(option)}
            />
            {T(modeWordingKeys[option])}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-col gap-1 text-sm" disabled={saving}>
        <legend className="mb-1">{T("buildings.nozzle")}</legend>
        {nozzleSizesMm.map((option) => (
          <label key={option} className="flex items-center gap-2">
            <input
              type="radio"
              name="buildings-nozzle"
              value={option}
              checked={draftNozzle === option}
              onChange={() => setDraftNozzle(option)}
            />
            {T(`buildings.nozzle.${option === 0.4 ? "04" : "02"}`)}
          </label>
        ))}
        <span className="text-zinc-500">{T("buildings.nozzleHint")}</span>
      </fieldset>
      {tooManyColors && <p className="text-sm text-red-600">{T("buildings.tooManyColors")}</p>}
      <p className="text-sm text-zinc-500">{T("buildings.colorHint")}</p>
    </form>
  );
}
