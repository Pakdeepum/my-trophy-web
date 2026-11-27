// Copy of MyTrophyService/libs/common/src/print-colors.ts. Keep in sync by hand.

import { terrainTypes, type ProjectView } from "@/types/api";

/**
 * Settings that decide which colors a print needs.
 */
export interface PrintColorInput {
  buildings: ProjectView["buildings"];
  colors: ProjectView["colors"];
}

/**
 * Distinct print colors of a project, lowercase, in first-seen order: the six
 * terrain colors (counted even when a type is not in the area), the route,
 * and the buildings while they are on. The base color does not count.
 */
export function PrintColors(project: PrintColorInput): string[] {
  const { colors } = project;
  const all = [...terrainTypes.map((type) => colors.terrainColors[type]), colors.routeColor];

  if (project.buildings.enabled) {
    all.push(colors.buildingColor);
  }

  return [...new Set(all.map((color) => color.toLowerCase()))];
}

/**
 * Number of distinct print colors (one filament each).
 */
export function CountPrintColors(project: PrintColorInput): number {
  return PrintColors(project).length;
}

/**
 * How many colors a project is over its limit (0 when within it).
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
