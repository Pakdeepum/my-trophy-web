import type { ModelPartRole, SlotPalette } from "@/types/api";

/**
 * Preview color of a model part: the hex of its slot's catalog filament.
 * The body prints in the `terrain` slot, every other part in the slot of the
 * same name.
 */
export function PartColor(role: ModelPartRole, palette: SlotPalette): string {
  return palette[role === "body" ? "terrain" : role].hex;
}
