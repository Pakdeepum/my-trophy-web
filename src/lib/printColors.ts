// Copy of MyTrophyService/libs/common/src/print-colors.ts. Keep in sync by hand.

import { terrainTypes, type ColorSlot, type ProjectView } from "@/types/api";

/**
 * Settings that decide which filaments a print needs.
 */
export interface PrintColorInput {
  buildings: Pick<ProjectView["buildings"], "enabled">;
  roads: ProjectView["roads"];
  colors: ProjectView["colors"];
}

/**
 * Color slots printed with the model: the six terrain types (counted even
 * when a type is not in the area), the route, and the buildings and the
 * roads while they are on. The base is printed separately and never counts.
 */
export function PrintSlots(project: Pick<PrintColorInput, "buildings" | "roads">): ColorSlot[] {
  const slots: ColorSlot[] = [...terrainTypes, "route"];

  if (project.buildings.enabled) {
    slots.push("buildings");
  }

  if (project.roads.enabled) {
    slots.push("roads");
  }

  return slots;
}

/**
 * Distinct filament ids the print needs, in slot order.
 */
export function PrintFilaments(project: PrintColorInput): string[] {
  return [...new Set(PrintSlots(project).map((slot) => project.colors.filaments[slot]))];
}

/**
 * Number of distinct print filaments (one printer slot each).
 */
export function CountPrintColors(project: PrintColorInput): number {
  return PrintFilaments(project).length;
}

/**
 * How many filaments a project is over its limit (0 when within it).
 */
export function ExcessPrintColors(project: PrintColorInput): number {
  return Math.max(0, CountPrintColors(project) - project.colors.maxColors);
}

/**
 * True when a change pushes a project further over its color limit (the
 * backend rejects such a change with TOO_MANY_COLORS).
 */
export function WorsensColorLimit(before: PrintColorInput, after: PrintColorInput): boolean {
  return ExcessPrintColors(after) > ExcessPrintColors(before);
}
