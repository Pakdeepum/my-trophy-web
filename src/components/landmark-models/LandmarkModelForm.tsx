"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { ErrorNotice } from "@/components/common/ErrorNotice";
import { LoadingIndicator } from "@/components/common/LoadingIndicator";
import { useWording } from "@/components/wording/WordingProvider";
import {
  ApiError,
  CreateLandmarkModel,
  GetBuildingsNear,
  GetLandmarkModelFileUrl,
  UpdateLandmarkModel,
} from "@/lib/apiClient";
import { GetErrorWordingKey } from "@/lib/errorWording";
import { FormatCount } from "@/lib/format";
import { PlaceModelOutline, RingCenter, RingLongestSideMeters } from "@/lib/modelOutline";
import { useStlModel, type StlSource } from "@/lib/useStlModel";
import {
  landmarkModelRejectReasons,
  landmarkModelUpload,
  type LandmarkModelRecord,
  type LonLat,
  type NearbyBuildingFeature,
  type NearbyBuildings,
  type PlaceSearchResult,
} from "@/types/api";
import { BuildingPickerMap, type FlyTarget, type LandmarkPickMode } from "./BuildingPickerMap";
import { PlaceSearch } from "./PlaceSearch";
import { StlPreview } from "./StlPreview";

/**
 * A request for the buildings near a point; `key` changes per request.
 */
interface NearbyRequest {
  key: number;
  point: LonLat;
}

/**
 * The answer to the latest finished request.
 */
type NearbyResult =
  | { key: number; status: "ready"; buildings: NearbyBuildings }
  | { key: number; status: "error"; errorKey: string };

/**
 * Client-side check of a picked STL. Returns a wording key, or null.
 */
function CheckFile(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(landmarkModelUpload.extension) || file.size === 0) {
    return "landmarkModels.reject.notStl";
  }

  if (file.size > landmarkModelUpload.maxBytes) {
    return "error.fileTooLarge";
  }

  return null;
}

/**
 * Wording key for a failed save: the reason an STL was rejected, a missing
 * model, or the common error keys.
 */
function SaveErrorKey(error: unknown): string {
  if (error instanceof ApiError) {
    const reason = error.details?.reason;

    if (
      error.code === "INVALID_FILE" &&
      landmarkModelRejectReasons.some((known) => known === reason)
    ) {
      return `landmarkModels.reject.${String(reason)}`;
    }

    if (error.code === "NOT_FOUND") {
      return "landmarkModels.notFound";
    }
  }

  return GetErrorWordingKey(error);
}

/**
 * Format a [lon, lat] point as "lat, lon" with 6 decimals (about 10 cm).
 */
function FormatPoint(point: LonLat): string {
  return `${point[1].toFixed(6)}, ${point[0].toFixed(6)}`;
}

/**
 * Create or edit a landmark model: name, STL file (with a 3D preview), the
 * place search, the map to pick the building or a point (a monument that is
 * not in the building data; the coordinates of the found place can be used
 * too), the rotation (with the model outline drawn over the pick) and the
 * QID. Mount it with a `key` per record so its state resets.
 */
export function LandmarkModelForm({
  record,
  OnSaved,
  OnCancel,
}: {
  record: LandmarkModelRecord | null;
  OnSaved: (record: LandmarkModelRecord) => void;
  OnCancel: () => void;
}) {
  const { T, language } = useWording();
  const [name, setName] = useState(record?.name ?? "");
  const [wikidata, setWikidata] = useState(record?.wikidata ?? "");
  const onPoint = record !== null && record.osmId === null;
  const [pickMode, setPickMode] = useState<LandmarkPickMode>(onPoint ? "point" : "building");
  const [osmId, setOsmId] = useState(record?.osmId ?? "");

  // The center of the picked building, and the point picked in point mode
  const [point, setPoint] = useState<LonLat | null>(onPoint ? null : (record?.point ?? null));
  const [freePoint, setFreePoint] = useState<LonLat | null>(onPoint ? (record?.point ?? null) : null);
  const [placePoint, setPlacePoint] = useState<LonLat | null>(null);
  const [rotationDeg, setRotationDeg] = useState(record?.rotationDeg ?? 0);
  const [picked, setPicked] = useState<{ id: string; file: File } | null>(null);
  const [fileErrorKey, setFileErrorKey] = useState<string | null>(null);
  const [flyTarget, setFlyTarget] = useState<FlyTarget | null>(null);
  const [nearbyRequest, setNearbyRequest] = useState<NearbyRequest | null>(
    record ? { key: 1, point: record.point } : null,
  );
  const [nearbyResult, setNearbyResult] = useState<NearbyResult | null>(null);
  const [shownBuildings, setShownBuildings] = useState<NearbyBuildings | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const stlSource: StlSource | null = picked
    ? { kind: "file", id: picked.id, file: picked.file }
    : record
      ? { kind: "url", id: `${record.id}|${record.updatedAt}`, url: GetLandmarkModelFileUrl(record.id) }
      : null;
  const model = useStlModel(stlSource);
  const selected =
    pickMode === "building"
      ? (shownBuildings?.features.find((feature) => feature.properties.osmId === osmId) ?? null)
      : null;
  const modelPoint = pickMode === "building" ? point : freePoint;
  const outline =
    model.status === "ready" && modelPoint
      ? PlaceModelOutline(
          model.outline,
          modelPoint,
          rotationDeg,
          selected ? RingLongestSideMeters(selected.geometry.coordinates[0]) : null,
        )
      : null;
  const nearbyLoading =
    nearbyRequest !== null && (!nearbyResult || nearbyResult.key !== nearbyRequest.key);
  const nearbyErrorKey =
    !nearbyLoading && nearbyResult?.status === "error" ? nearbyResult.errorKey : null;

  // Load the buildings of the latest request; state is set only in callbacks
  useEffect(() => {
    if (!nearbyRequest) {
      return;
    }

    let cancelled = false;

    GetBuildingsNear(nearbyRequest.point[0], nearbyRequest.point[1]).then(
      (buildings) => {
        if (!cancelled) {
          setNearbyResult({ key: nearbyRequest.key, status: "ready", buildings });
          setShownBuildings(buildings);
        }
      },
      (error: unknown) => {
        if (!cancelled) {
          setNearbyResult({
            key: nearbyRequest.key,
            status: "error",
            errorKey: GetErrorWordingKey(error),
          });
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [nearbyRequest]);

  /**
   * Ask for the buildings around a point.
   */
  function LoadBuildings(center: LonLat) {
    setNearbyRequest((previous) => ({ key: (previous?.key ?? 0) + 1, point: center }));
  }

  /**
   * Keep the picked STL (checked here first; the backend checks it fully).
   */
  function HandleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    const checkKey = file ? CheckFile(file) : null;

    setFileErrorKey(checkKey);
    setPicked(file && !checkKey ? { id: crypto.randomUUID(), file } : null);
  }

  /**
   * A place from the search: take its QID (and its label when there is no
   * name yet), fly there and load the buildings around it. Its coordinates
   * can then be used as the model's point.
   */
  function HandlePlace(result: PlaceSearchResult) {
    setWikidata(result.wikidata);
    setPlacePoint(result.point);

    if (!name.trim()) {
      setName(result.label.slice(0, landmarkModelUpload.maxNameLength));
    }

    if (result.point) {
      const target = result.point;

      setFlyTarget((previous) => ({ key: (previous?.key ?? 0) + 1, point: target }));
      LoadBuildings(target);
    }
  }

  /**
   * Place the model on the coordinates of the found place (point mode).
   */
  function HandleUsePlacePoint() {
    if (placePoint) {
      setPickMode("point");
      setFreePoint(placePoint);
    }
  }

  /**
   * A building clicked on the map: the model replaces it and is centered on
   * it. Its own (or its place's) QID and name fill empty fields.
   */
  function HandleSelect(feature: NearbyBuildingFeature) {
    const { properties } = feature;
    const label = properties.name ?? properties.placeName;
    const qid = properties.wikidata ?? properties.placeWikidata;

    setOsmId(properties.osmId);
    setPoint(RingCenter(feature.geometry.coordinates[0]));

    if (!wikidata.trim() && qid) {
      setWikidata(qid);
    }

    if (!name.trim() && label) {
      setName(label.slice(0, landmarkModelUpload.maxNameLength));
    }
  }

  /**
   * Check the form, then create or update the model.
   */
  async function HandleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!name.trim()) {
      setErrorKey("landmarkModels.form.needName");

      return;
    }

    const file = picked?.file ?? null;

    if (!record && !file) {
      setErrorKey("landmarkModels.form.needFile");

      return;
    }

    if (pickMode === "building" && (!osmId || !point)) {
      setErrorKey("landmarkModels.form.needBuilding");

      return;
    }

    if (pickMode === "point" && !freePoint) {
      setErrorKey("landmarkModels.form.needPoint");

      return;
    }

    const fields = {
      name: name.trim(),
      wikidata: wikidata.trim() || null,
      osmId: pickMode === "building" ? osmId : null,
      point: (pickMode === "building" ? point : freePoint) as LonLat,
      rotationDeg,
    };

    setSaving(true);
    setErrorKey(null);

    try {
      if (record) {
        OnSaved(await UpdateLandmarkModel(record.id, fields, file));
      } else if (file) {
        OnSaved(await CreateLandmarkModel(fields, file));
      }
    } catch (error) {
      setErrorKey(SaveErrorKey(error));
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={HandleSubmit}
      className="flex flex-col gap-5 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
    >
      <h2 className="text-lg font-semibold">
        {record ? T("landmarkModels.form.titleEdit") : T("landmarkModels.form.titleNew")}
      </h2>

      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">{T("landmarkModels.form.name")}</span>
        <input
          type="text"
          value={name}
          maxLength={landmarkModelUpload.maxNameLength}
          onChange={(event) => setName(event.target.value)}
          disabled={saving}
          className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">
          {record ? T("landmarkModels.form.replaceFile") : T("landmarkModels.form.file")}
        </span>
        <input
          type="file"
          accept={landmarkModelUpload.extension}
          onChange={HandleFileChange}
          disabled={saving}
          className="text-sm file:mr-3 file:rounded file:border file:border-zinc-300 file:bg-zinc-50 file:px-3 file:py-1"
        />
        <span className="text-sm text-zinc-500">{T("landmarkModels.form.fileHint")}</span>
        {record && !picked && (
          <span className="text-sm text-zinc-500">
            {record.file.originalName} · {FormatCount(record.file.triangleCount, language)}{" "}
            {T("landmarkModels.list.triangles")}
          </span>
        )}
      </label>
      {fileErrorKey && <ErrorNotice wordingKey={fileErrorKey} />}

      {model.status === "loading" && <LoadingIndicator />}
      {model.status === "error" && <ErrorNotice wordingKey={model.errorKey} />}
      {model.status === "ready" && (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">{T("landmarkModels.preview")}</span>
          <StlPreview geometry={model.geometry} rotationDeg={rotationDeg} />
        </div>
      )}

      <PlaceSearch OnPick={HandlePlace} />
      {placePoint && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <button
            type="button"
            onClick={HandleUsePlacePoint}
            disabled={saving}
            className="rounded border border-zinc-300 px-3 py-1 disabled:opacity-50 dark:border-zinc-700"
          >
            {T("landmarkModels.usePlacePoint")}
          </button>
          <span className="text-zinc-500">{FormatPoint(placePoint)}</span>
        </div>
      )}

      <fieldset className="flex flex-col gap-1 text-sm" disabled={saving}>
        <legend className="mb-1 font-medium">{T("landmarkModels.pick")}</legend>
        {(["building", "point"] as const).map((option) => (
          <label key={option} className="flex items-center gap-2">
            <input
              type="radio"
              name="landmark-pick-mode"
              value={option}
              checked={pickMode === option}
              onChange={() => setPickMode(option)}
            />
            {T(`landmarkModels.pick.${option}`)}
          </label>
        ))}
      </fieldset>

      <BuildingPickerMap
        initialPoint={record?.point ?? null}
        flyTarget={flyTarget}
        buildings={shownBuildings}
        pickMode={pickMode}
        selectedOsmId={osmId || null}
        pickedPoint={freePoint}
        outline={outline}
        loading={nearbyLoading}
        OnLoadHere={LoadBuildings}
        OnSelect={HandleSelect}
        OnPickPoint={setFreePoint}
      />
      {nearbyErrorKey && (
        <ErrorNotice
          wordingKey={nearbyErrorKey}
          onRetry={nearbyRequest ? () => LoadBuildings(nearbyRequest.point) : undefined}
        />
      )}

      {pickMode === "point" ? (
        <p className="text-sm">
          <span className="font-medium">{T("landmarkModels.selected.point")}: </span>
          {freePoint ? (
            FormatPoint(freePoint)
          ) : (
            <span className="text-zinc-500">{T("landmarkModels.selected.pointNone")}</span>
          )}
        </p>
      ) : (
        <p className="text-sm">
          <span className="font-medium">{T("landmarkModels.selected")}: </span>
          {osmId ? (
            <>
              {selected?.properties.name ?? osmId}
              {selected?.properties.name && (
                <span className="text-zinc-500"> ({osmId})</span>
              )}
              {selected?.properties.placeName && (
                <span className="text-zinc-500">
                  {" "}
                  · {T("landmarkModels.selected.place")} {selected.properties.placeName}
                </span>
              )}
            </>
          ) : (
            <span className="text-zinc-500">{T("landmarkModels.selected.none")}</span>
          )}
        </p>
      )}

      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">{T("landmarkModels.form.rotation")}</span>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={359}
            step={1}
            value={rotationDeg}
            onChange={(event) => setRotationDeg(Number(event.target.value))}
            disabled={saving}
            className="flex-1"
          />
          <input
            type="number"
            min={0}
            max={359}
            step={1}
            value={rotationDeg}
            onChange={(event) => {
              const value = Math.round(Number(event.target.value));

              setRotationDeg(Number.isFinite(value) ? ((value % 360) + 360) % 360 : 0);
            }}
            disabled={saving}
            className="w-20 rounded border border-zinc-300 px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900"
          />
        </div>
        <span className="text-sm text-zinc-500">{T("landmarkModels.form.rotationHint")}</span>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">{T("landmarkModels.form.wikidata")}</span>
        <input
          type="text"
          value={wikidata}
          maxLength={16}
          onChange={(event) => setWikidata(event.target.value.trim().toUpperCase())}
          disabled={saving}
          className="w-48 rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>

      {errorKey && <ErrorNotice wordingKey={errorKey} />}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {saving ? T("landmarkModels.form.saving") : T("landmarkModels.form.save")}
        </button>
        <button
          type="button"
          onClick={OnCancel}
          disabled={saving}
          className="rounded border border-zinc-300 px-4 py-2 disabled:opacity-50 dark:border-zinc-700"
        >
          {T("landmarkModels.form.cancel")}
        </button>
      </div>
    </form>
  );
}
