import type { ModelPartRole, ProjectView } from "@/types/api";

/**
 * Preview color of a model part from the project colors.
 * Body uses the terrain color, the route and buildings use their own colors,
 * and every other part uses the color of its terrain type.
 */
export function PartColor(role: ModelPartRole, colors: ProjectView["colors"]): string {
  if (role === "route") {
    return colors.routeColor;
  }

  if (role === "buildings") {
    return colors.buildingColor;
  }

  if (role === "body") {
    return colors.terrainColors.terrain;
  }

  return colors.terrainColors[role];
}
