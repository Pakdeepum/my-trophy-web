"use client";

import { ErrorNotice } from "@/components/common/ErrorNotice";
import { useWording } from "@/components/wording/WordingProvider";
import { FormatCount } from "@/lib/format";
import type { BuildingLayerState } from "@/lib/useBuildingLayer";

const osmCopyrightUrl = "https://www.openstreetmap.org/copyright";

/**
 * Building layer status under the map: loading, error with retry, area too
 * large, or the counts: printable / dropped buildings (city blocks), or the
 * placed landmarks and a notice when Wikidata could not be reached
 * (landmarks), plus the landmark models when there are any. Always links
 * the ODbL attribution while buildings are on.
 */
export function BuildingsStatus({
  state,
  onRetry,
}: {
  state: BuildingLayerState;
  onRetry: () => void;
}) {
  const { T, language } = useWording();

  if (state.status === "off") {
    return null;
  }

  if (state.status === "error") {
    return <ErrorNotice wordingKey={state.errorKey} onRetry={onRetry} />;
  }

  const attribution = (
    <a
      href={osmCopyrightUrl}
      target="_blank"
      rel="noreferrer"
      className="text-xs text-zinc-500 hover:underline"
    >
      {T("attribution.osmBuildings")}
    </a>
  );

  if (state.status === "loading") {
    return (
      <div className="flex flex-col gap-1 text-sm text-zinc-500">
        <p>{T("buildings.loading")}</p>
        {attribution}
      </div>
    );
  }

  const { meta } = state.layer;
  const isLandmarks = meta.mode === "landmarks";

  if (meta.skippedReason === "areaTooLarge") {
    return (
      <div className="flex flex-col gap-1 text-sm text-zinc-500">
        <p>{T("buildings.areaTooLarge")}</p>
        {attribution}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1 text-sm text-zinc-600 dark:text-zinc-400">
      {meta.keptCount === 0 && <p>{T("buildings.none")}</p>}
      {isLandmarks && meta.fame === "tagsOnly" && (
        <p className="text-amber-700 dark:text-amber-300">{T("buildings.fameTagsOnly")}</p>
      )}
      <dl className="flex flex-wrap gap-x-6 gap-y-1">
        {isLandmarks ? (
          <div className="flex gap-1">
            <dt>{T("buildings.landmarkCount")}:</dt>
            <dd>{FormatCount(meta.landmarkCount ?? 0, language)}</dd>
          </div>
        ) : (
          <>
            <div className="flex gap-1">
              <dt>{T("buildings.blockCount")}:</dt>
              <dd>{FormatCount(meta.blockCount ?? 0, language)}</dd>
            </div>
            {(meta.towerCount ?? 0) > 0 && (
              <div className="flex gap-1">
                <dt>{T("buildings.towerCount")}:</dt>
                <dd>{FormatCount(meta.towerCount ?? 0, language)}</dd>
              </div>
            )}
          </>
        )}
        {meta.modelCount > 0 && (
          <div className="flex gap-1">
            <dt>{T("buildings.modelCount")}:</dt>
            <dd>{FormatCount(meta.modelCount, language)}</dd>
          </div>
        )}
        {meta.droppedSmallCount > 0 && (
          <div className="flex gap-1">
            <dt>{T("buildings.droppedSmall")}:</dt>
            <dd>{FormatCount(meta.droppedSmallCount, language)}</dd>
          </div>
        )}
        {!isLandmarks && meta.droppedLimitCount > 0 && (
          <div className="flex gap-1">
            <dt>{T("buildings.droppedLimit")}:</dt>
            <dd>{FormatCount(meta.droppedLimitCount, language)}</dd>
          </div>
        )}
      </dl>
      {attribution}
    </div>
  );
}
