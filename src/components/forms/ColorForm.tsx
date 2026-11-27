"use client";

import { useId, useState, type FormEvent } from "react";
import { useWording } from "@/components/wording/WordingProvider";
import { PrintColors, WorsensColorLimit } from "@/lib/printColors";
import {
  colorLimits,
  terrainTypes,
  type ColorLimit,
  type ProjectChanges,
  type ProjectView,
  type TerrainType,
} from "@/types/api";

type ProjectColors = ProjectView["colors"];

/**
 * One color picker with its label and hex value. `listId` points to a
 * datalist of the colors in use, so the browser offers them as swatches.
 */
function ColorField({
  label,
  value,
  listId,
  disabled,
  hint,
  onChange,
}: {
  label: string;
  value: string;
  listId: string;
  disabled: boolean;
  hint?: string;
  onChange: (color: string) => void;
}) {
  return (
    <label className="flex flex-wrap items-center gap-2 text-sm">
      <input
        type="color"
        value={value}
        list={listId}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="h-8 w-10 cursor-pointer rounded border border-zinc-300 bg-transparent dark:border-zinc-700"
      />
      <span>{label}</span>
      <span className="font-mono text-xs text-zinc-500">{value}</span>
      {hint && <span className="text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

/**
 * Colors of the six terrain types, the route, the buildings and the base, and
 * the color limit (4 or 7). Shows the print colors in use; types that share a
 * color print as one part. A change that goes over the limit cannot be saved.
 * Mount with `key={project.updatedAt}` so the draft resets after a save.
 */
export function ColorForm({
  project,
  saving,
  onSave,
}: {
  project: ProjectView;
  saving: boolean;
  onSave: (changes: ProjectChanges) => void;
}) {
  const { T } = useWording();
  const listId = useId();
  const [colors, setColors] = useState<ProjectColors>(project.colors);
  const draft = { buildings: project.buildings, colors };
  const usedColors = PrintColors(draft);
  const overLimit = usedColors.length > colors.maxColors;
  const blocked = WorsensColorLimit(project, draft);
  const changed = JSON.stringify(colors) !== JSON.stringify(project.colors);

  /**
   * Change the color of one terrain type.
   */
  function SetTerrainColor(type: TerrainType, color: string) {
    setColors((current) => ({
      ...current,
      terrainColors: { ...current.terrainColors, [type]: color },
    }));
  }

  /**
   * Change the route, building or base color.
   */
  function SetColor(key: "routeColor" | "buildingColor" | "baseColor", color: string) {
    setColors((current) => ({ ...current, [key]: color }));
  }

  /**
   * Save all colors and the limit.
   */
  function HandleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave({ colors });
  }

  return (
    <form onSubmit={HandleSubmit} className="flex flex-col gap-4">
      <datalist id={listId}>
        {usedColors.map((color) => (
          <option key={color} value={color} />
        ))}
      </datalist>

      <fieldset className="flex flex-col gap-2" disabled={saving}>
        <legend className="text-sm font-medium">{T("colors.terrainTitle")}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {terrainTypes.map((type) => (
            <ColorField
              key={type}
              label={T(`colors.type.${type}`)}
              value={colors.terrainColors[type]}
              listId={listId}
              disabled={saving}
              onChange={(color) => SetTerrainColor(type, color)}
            />
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <ColorField
          label={T("colors.route")}
          value={colors.routeColor}
          listId={listId}
          disabled={saving}
          onChange={(color) => SetColor("routeColor", color)}
        />
        <ColorField
          label={T("colors.buildings")}
          value={colors.buildingColor}
          listId={listId}
          disabled={saving}
          hint={project.buildings.enabled ? undefined : T("colors.buildingsOff")}
          onChange={(color) => SetColor("buildingColor", color)}
        />
        <ColorField
          label={T("colors.base")}
          value={colors.baseColor}
          listId={listId}
          disabled={saving}
          onChange={(color) => SetColor("baseColor", color)}
        />
      </div>

      <div className="flex flex-wrap items-end gap-6">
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

        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">
            {T("colors.inUse")}: {usedColors.length} / {colors.maxColors}
          </span>
          <span className="flex gap-1">
            {usedColors.map((color) => (
              <span
                key={color}
                title={color}
                className="h-5 w-5 rounded border border-zinc-400"
                style={{ backgroundColor: color }}
              />
            ))}
          </span>
        </div>
      </div>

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
