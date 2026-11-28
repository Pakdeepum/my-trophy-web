"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { setWorkerUrl } from "maplibre-gl";
import { useEffect, useRef } from "react";
import MapView, {
  AttributionControl,
  Layer,
  NavigationControl,
  Source,
  type MapLayerMouseEvent,
  type MapRef,
} from "react-map-gl/maplibre";
import { useWording } from "@/components/wording/WordingProvider";
import type { MapOutline } from "@/lib/modelOutline";
import type { LonLat, NearbyBuildingFeature, NearbyBuildings } from "@/types/api";

// Same worker setup as RouteMap: the worker is copied to public/
setWorkerUrl("/maplibre-gl-worker.mjs");

const mapStyleUrl = "https://tiles.openfreemap.org/styles/liberty";
const overviewView = { longitude: 100.99, latitude: 13.0, zoom: 5 };
const closeZoom = 17;

/**
 * A point the map should fly to; `key` changes per request, so the same
 * point can be asked twice.
 */
export interface FlyTarget {
  key: number;
  point: LonLat;
}

/**
 * Map for picking the building a landmark model replaces: the OSM buildings
 * near a point (clickable), the picked one highlighted, and the model
 * outline over it. "Load buildings here" asks for the buildings around the
 * map center.
 */
export function BuildingPickerMap({
  initialPoint,
  flyTarget,
  buildings,
  selectedOsmId,
  outline,
  loading,
  OnLoadHere,
  OnSelect,
}: {
  initialPoint: LonLat | null;
  flyTarget: FlyTarget | null;
  buildings: NearbyBuildings | null;
  selectedOsmId: string | null;
  outline: MapOutline | null;
  loading: boolean;
  OnLoadHere: (center: LonLat) => void;
  OnSelect: (feature: NearbyBuildingFeature) => void;
}) {
  const { T } = useWording();
  const mapRef = useRef<MapRef>(null);
  const flyKey = flyTarget?.key ?? 0;
  const flyLon = flyTarget?.point[0] ?? 0;
  const flyLat = flyTarget?.point[1] ?? 0;
  const buildingsBbox = buildings?.bbox ?? null;
  const bboxKey = buildingsBbox ? buildingsBbox.join(",") : "";

  // Fly to a picked place; no React state is set here
  useEffect(() => {
    if (flyKey > 0) {
      mapRef.current?.flyTo({ center: [flyLon, flyLat], zoom: closeZoom, duration: 800 });
    }
  }, [flyKey, flyLon, flyLat]);

  // Show the whole box of newly loaded buildings
  useEffect(() => {
    if (bboxKey) {
      const [west, south, east, north] = bboxKey.split(",").map(Number);

      mapRef.current?.fitBounds(
        [
          [west, south],
          [east, north],
        ],
        { padding: 24, duration: 400 },
      );
    }
  }, [bboxKey]);

  /**
   * Pick the clicked building.
   */
  function HandleClick(event: MapLayerMouseEvent) {
    const osmId = event.features?.[0]?.properties?.osmId;
    const feature = buildings?.features.find((item) => item.properties.osmId === osmId);

    if (feature) {
      OnSelect(feature);
    }
  }

  /**
   * Ask for the buildings around the map center.
   */
  function HandleLoadHere() {
    const center = mapRef.current?.getCenter();

    if (center) {
      OnLoadHere([center.lng, center.lat]);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={HandleLoadHere}
          disabled={loading}
          className="rounded border border-zinc-300 px-3 py-1 text-sm disabled:opacity-50 dark:border-zinc-700"
        >
          {T("landmarkModels.map.load")}
        </button>
        <span className="text-sm text-zinc-500">
          {loading ? T("landmarkModels.map.loading") : T("landmarkModels.map.hint")}
        </span>
      </div>
      <div className="h-[50vh] min-h-72 overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
        <MapView
          ref={mapRef}
          mapStyle={mapStyleUrl}
          initialViewState={
            initialPoint
              ? { longitude: initialPoint[0], latitude: initialPoint[1], zoom: closeZoom }
              : overviewView
          }
          attributionControl={false}
          interactiveLayerIds={buildings ? ["nearby-fill"] : []}
          onClick={HandleClick}
          cursor="pointer"
          style={{ width: "100%", height: "100%" }}
        >
          <NavigationControl position="top-right" />
          <AttributionControl compact={false} />
          {buildings && (
            <Source
              id="nearby"
              type="geojson"
              data={buildings}
              attribution={T("attribution.osmBuildings")}
            >
              <Layer
                id="nearby-fill"
                type="fill"
                paint={{
                  "fill-color": [
                    "case",
                    ["==", ["get", "osmId"], selectedOsmId ?? ""],
                    "#d97706",
                    "#a1a1aa",
                  ],
                  "fill-opacity": 0.7,
                }}
              />
              <Layer
                id="nearby-line"
                type="line"
                paint={{ "line-color": "#3f3f46", "line-width": 0.5 }}
              />
            </Source>
          )}
          {outline && (
            <Source
              id="model-outline"
              type="geojson"
              data={{
                type: "FeatureCollection",
                features: [
                  {
                    type: "Feature",
                    properties: {},
                    geometry: { type: "LineString", coordinates: outline.ring },
                  },
                  {
                    type: "Feature",
                    properties: {},
                    geometry: { type: "LineString", coordinates: outline.front },
                  },
                ],
              }}
            >
              <Layer
                id="model-outline-line"
                type="line"
                paint={{ "line-color": "#1d4ed8", "line-width": 2 }}
              />
            </Source>
          )}
        </MapView>
      </div>
    </div>
  );
}
