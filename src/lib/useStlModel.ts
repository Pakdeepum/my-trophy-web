"use client";

import { useEffect, useState } from "react";
import type { BufferGeometry } from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { FetchModelFile } from "@/lib/apiClient";
import { GetErrorWordingKey } from "@/lib/errorWording";
import { BuildModelOutline, type ModelOutline } from "@/lib/modelOutline";

/**
 * Where an STL comes from: a local file the user picked (with an id that
 * changes per pick) or a URL on the gateway.
 */
export type StlSource =
  | { kind: "file"; id: string; file: File }
  | { kind: "url"; id: string; url: string };

/**
 * A loaded STL: its geometry (for the preview) and its outline (for the map).
 */
export type StlModelState =
  | { status: "none" }
  | { status: "loading" }
  | { status: "ready"; geometry: BufferGeometry; outline: ModelOutline }
  | { status: "error"; errorKey: string };

/**
 * Result of one load, tagged with the source id it belongs to.
 */
type StoredResult =
  | { id: string; status: "ready"; geometry: BufferGeometry; outline: ModelOutline }
  | { id: string; status: "error"; errorKey: string };

/**
 * Load and parse an STL from a picked file or a URL. State is set only in
 * promise callbacks; a result for an older source shows as loading. The
 * geometry is disposed when the source changes or the component unmounts.
 */
export function useStlModel(source: StlSource | null): StlModelState {
  const [stored, setStored] = useState<StoredResult | null>(null);
  const sourceId = source?.id ?? "";
  const file = source?.kind === "file" ? source.file : null;
  const url = source?.kind === "url" ? source.url : null;

  // Read the bytes, parse them, and keep the result for this source id
  useEffect(() => {
    if (!sourceId) {
      return;
    }

    let cancelled = false;
    let geometry: BufferGeometry | null = null;
    const bytes = file ? file.arrayBuffer() : FetchModelFile(url ?? "");

    bytes
      .then((buffer) => {
        geometry = new STLLoader().parse(buffer);

        if (cancelled) {
          geometry.dispose();

          return;
        }

        setStored({
          id: sourceId,
          status: "ready",
          geometry,
          outline: BuildModelOutline(geometry),
        });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setStored({ id: sourceId, status: "error", errorKey: GetErrorWordingKey(error) });
        }
      });

    return () => {
      cancelled = true;
      geometry?.dispose();
    };
  }, [sourceId, file, url]);

  if (!source) {
    return { status: "none" };
  }

  if (!stored || stored.id !== sourceId) {
    return { status: "loading" };
  }

  return stored.status === "ready"
    ? { status: "ready", geometry: stored.geometry, outline: stored.outline }
    : { status: "error", errorKey: stored.errorKey };
}
