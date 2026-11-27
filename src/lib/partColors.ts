import type { ModelPartRole, ProjectView } from "@/types/api";

/**
 * Preview color of a model part from the project colors.
 * Body uses the terrain color, the route and buildings use their own colors,
 * and a terrain type without its own color falls back to the terrain color.
 */
export function PartColor(role: ModelPartRole, colors: ProjectView["colors"]): string {
  if (role === "route") {
    return colors.routeColor;
  }

  if (role === "buildings") {
    return colors.buildingColor;
  }

  if (role === "body" || role === "terrain") {
    return colors.terrainColors.terrain;
  }

  return colors.terrainColors[role] ?? colors.terrainColors.terrain;
}
