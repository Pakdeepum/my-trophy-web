"use client";

import { useState, type FormEvent } from "react";
import {
  FilamentOptionLabel,
  FilamentSelect,
  type FilamentGroup,
} from "@/components/forms/FilamentSelect";
import { useWording } from "@/components/wording/WordingProvider";
import { PrintFilaments, WorsensColorLimit } from "@/lib/printColors";
import {
  colorLimits,
  colorSlots,
  filamentMaterials,
  type ColorLimit,
  type ColorSlot,
  type Filament,
  type FilamentMaterial,
  type ProjectChanges,
  type ProjectView,
} from "@/types/api";

type ProjectColors = ProjectView["colors"];

/**
 * Wording key of a slot label.
 */
function SlotLabelKey(slot: ColorSlot): string {
  if (slot === "route") {
    return "colors.route";
  }

  if (slot === "buildings") {
    return "colors.buildings";
  }

  if (slot === "roads") {
    return "colors.roads";
  }

  if (slot === "base") {
    return "colors.baseFilament";
  }

  if (slot === "plate") {
    return "colors.plate";
  }

  if (slot === "plateText") {
    return "colors.plateText";
  }

  return `colors.type.${slot}`;
}

/**
 * Filaments a slot can pick, grouped by brand and product line: every
 * available filament of the material, plus the slot's current filament when
 * it is no longer sold.
 */
function SlotOptions(
  filaments: Filament[],
  material: FilamentMaterial,
  currentId: string,
): FilamentGroup[] {
  const groups = new Map<string, Filament[]>();

  for (const filament of filaments) {
    const usable =
      filament.material === material &&
      (filament.available !== false || filament.id === currentId);

    if (!usable) {
      continue;
    }

    const label = `${filament.brand} ${filament.group}`;

    groups.set(label, [...(groups.get(label) ?? []), filament]);
  }

  return [...groups].map(([label, items]) => ({ label, filaments: items }));
}

/**
 * Material, one catalog filament per color slot (six terrain types, route,
 * buildings, roads, base, nameplate and its letters) and the color limit (4 or 7). Shows the print filaments in
 * use; slots that share a filament print as one part. A change that goes over
 * the limit cannot be saved. While the material is being changed, the slots
 * are locked and Apply sends only the material and the limit; the backend
 * then picks the closest filaments of the new material.
 * Mount with `key={project.updatedAt}` so the draft resets after a save.
 */
export function ColorForm({
  project,
  filaments,
  saving,
  onSave,
}: {
  project: ProjectView;
  filaments: Filament[];
  saving: boolean;
  onSave: (changes: ProjectChanges) => void;
}) {
  const { T } = useWording();
  const [colors, setColors] = useState<ProjectColors>(project.colors);
  const byId = new Map(filaments.map((filament) => [filament.id, filament]));
  const materialChanged = colors.material !== project.colors.material;
  const draft = { buildings: project.buildings, roads: project.roads, colors };
  const usedIds = PrintFilaments(draft);
  const overLimit = !materialChanged && usedIds.length > colors.maxColors;
  const blocked = !materialChanged && WorsensColorLimit(project, draft);
  const changed = JSON.stringify(colors) !== JSON.stringify(project.colors);

  /**
   * Pick the filament of one slot.
   */
  function SetSlot(slot: ColorSlot, id: string) {
    setColors((current) => ({
      ...current,
      filaments: { ...current.filaments, [slot]: id },
    }));
  }

  /**
   * Save the colors. A material change sends only the material and the limit.
   */
  function HandleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave({
      colors: materialChanged
        ? { material: colors.material, maxColors: colors.maxColors }
        : colors,
    });
  }

  return (
    <form onSubmit={HandleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-6">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">{T("colors.material")}</span>
          <select
            value={colors.material}
            onChange={(event) =>
              setColors({
                ...project.colors,
                material: event.target.value as FilamentMaterial,
                maxColors: colors.maxColors,
              })
            }
            disabled={saving}
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
          >
            {filamentMaterials.map((material) => (
              <option key={material} value={material}>
                {T(`colors.material.${material}`)}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">{T("colors.maxColors")}</span>
          <select
            value={colors.maxColors}
            onChange={(event) =>
              setColors((current) => ({
                ...current,
                maxColors: Number(event.target.value) as ColorLimit,
              }))
            }
            disabled={saving}
            className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
          >
            {colorLimits.map((limit) => (
              <option key={limit} value={limit}>
                {T(`colors.maxColors.${limit}`)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-sm text-zinc-500">{T("colors.materialHint")}</p>

      <div className="grid gap-3 sm:grid-cols-2">
        {colorSlots.map((slot) => (
          <div key={slot} className="flex flex-col gap-1 text-sm">
            <span>
              {T(SlotLabelKey(slot))}
              {slot === "buildings" && !project.buildings.enabled && (
                <span className="ml-2 text-xs text-zinc-500">{T("colors.buildingsOff")}</span>
              )}
              {slot === "roads" && !project.roads.enabled && (
                <span className="ml-2 text-xs text-zinc-500">{T("colors.roadsOff")}</span>
              )}
            </span>
            <FilamentSelect
              value={colors.filaments[slot]}
              groups={SlotOptions(filaments, project.colors.material, project.colors.filaments[slot])}
              disabled={saving || materialChanged}
              unavailableLabel={T("colors.unavailable")}
              onChange={(id) => SetSlot(slot, id)}
            />
          </div>
        ))}
      </div>

      {!materialChanged && (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">
            {T("colors.inUse")}: {usedIds.length} / {colors.maxColors}
          </span>
          <span className="flex flex-wrap gap-1">
            {usedIds.map((id) => {
              const filament = byId.get(id);

              return (
                <span
                  key={id}
                  title={
                    filament
                      ? `${filament.brand} ${filament.group} ${FilamentOptionLabel(filament)}`
                      : id
                  }
                  className="h-5 w-5 rounded border border-zinc-400"
                  style={{ backgroundColor: filament?.hex ?? "transparent" }}
                />
              );
            })}
          </span>
        </div>
      )}

      <p className="text-sm text-zinc-500">{T("colors.hint")}</p>
      {overLimit && <p className="text-sm text-red-600">{T("colors.tooMany")}</p>}

      <button
        type="submit"
        disabled={saving || !changed || blocked}
        className="self-start rounded border border-zinc-400 px-4 py-2 hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
      >
        {saving ? T("settings.saving") : T("settings.apply")}
      </button>
    </form>
  );
}
