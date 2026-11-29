"use client";

import { useEffect, useState } from "react";
import { GetProjectBuildings } from "@/lib/apiClient";
import { GetErrorWordingKey } from "@/lib/errorWording";
import type { BuildingLayer, ProjectView } from "@/types/api";

/**
 * Building layer of the shown project: off, loading, ready or failed.
 */
export type BuildingLayerState =
  | { status: "off" }
  | { status: "loading" }
  | { status: "ready"; layer: BuildingLayer }
  | { status: "error"; errorKey: string };

/**
 * Result of one request, tagged with the request key it belongs to.
 */
type StoredResult =
  | { key: string; status: "ready"; layer: BuildingLayer }
  | { key: string; status: "error"; errorKey: string };

/**
 * Load the printable OSM buildings of a project while its buildings toggle is
 * on. It loads again when the area, shape, size, building mode or route
 * width changes (both modes avoid the route), in landmarks mode also when
 * the roads toggle changes (the landmarks avoid the roads), when the
 * landmark models near the area change, or on `Retry`.
 * State is set only in promise callbacks; a result for an older key shows as
 * loading, so no state is reset inside the effect.
 */
export function useBuildingLayer(project: ProjectView | null): {
  state: BuildingLayerState;
  Retry: () => void;
} {
  const [stored, setStored] = useState<StoredResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const enabled = project?.buildings.enabled ?? false;
  const projectId = project?.id ?? "";
  const key = project
    ? [
        project.id,
        project.area.centerLat,
        project.area.centerLon,
        project.area.sizeMeters,
        project.frame.shape,
        project.frame.sizeMm,
        project.buildings.mode,
        project.print.nozzleMm,
        project.route.widthMm,
        project.buildings.mode === "landmarks" ? project.roads.enabled : "",
        JSON.stringify(project.landmarkModels ?? []),
        attempt,
      ].join("|")
    : "";

  // Fetch the layer for the current key; ignore answers for an older key
  useEffect(() => {
    if (!enabled || !projectId) {
      return;
    }

    let cancelled = false;

    GetProjectBuildings(projectId).then(
      (layer) => {
        if (!cancelled) {
          setStored({ key, status: "ready", layer });
        }
      },
      (error: unknown) => {
        if (!cancelled) {
          setStored({ key, status: "error", errorKey: GetErrorWordingKey(error) });
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [enabled, projectId, key]);

  /**
   * Ask again after an error.
   */
  function Retry() {
    setAttempt((value) => value + 1);
  }

  if (!enabled) {
    return { state: { status: "off" }, Retry };
  }

  if (!stored || stored.key !== key) {
    return { state: { status: "loading" }, Retry };
  }

  return {
    state:
      stored.status === "ready"
        ? { status: "ready", layer: stored.layer }
        : { status: "error", errorKey: stored.errorKey },
    Retry,
  };
}
