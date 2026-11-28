"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { setWorkerUrl, type Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import MapView, {
  AttributionControl,
  Layer,
  NavigationControl,
  Source,
  type MapRef,
} from "react-map-gl/maplibre";
import { useWording } from "@/components/wording/WordingProvider";
import type { BuildingLayer, FrameOutlineFeature, RouteFeature } from "@/types/api";

// maplibre-gl 6 builds the worker URL next to its own module URL, which breaks
// after bundling. The worker is copied to public/ by scripts/copy-maplibre-worker.mjs.
setWorkerUrl("/maplibre-gl-worker.mjs");

const mapStyleUrl = "https://tiles.openfreemap.org/styles/liberty";
const fitOptions = { padding: 48, maxZoom: 16 };
const styleBuildingSourceLayer = "building";

/**
 * Show or hide the map style's own building layers (OpenMapTiles
 * `source-layer: building`, both the flat and the 3D layer).
 */
function SetStyleBuildingsVisible(map: MapLibreMap, visible: boolean) {
  for (const layer of map.getStyle().layers) {
    if ("source-layer" in layer && layer["source-layer"] === styleBuildingSourceLayer) {
      map.setLayoutProperty(layer.id, "visibility", visible ? "visible" : "none");
    }
  }
}

/**
 * Map with the frame outline (from the backend), the printable buildings and
 * the GPX route on top. The view fits the outline and refits when it changes.
 * While the buildings toggle is on, the style's own buildings are hidden, so
 * the map shows only the buildings that print.
 * OpenFreeMap style supplies the OpenStreetMap / OpenMapTiles attribution.
 */
export function RouteMap({
  route,
  frameOutline,
  buildingsEnabled,
  buildings,
  buildingColor,
}: {
  route: RouteFeature;
  frameOutline: FrameOutlineFeature;
  buildingsEnabled: boolean;
  buildings: BuildingLayer | null;
  buildingColor: string;
}) {
  const { T } = useWording();
  const mapRef = useRef<MapRef>(null);
  const [styleLoaded, setStyleLoaded] = useState(false);

  // Refit after a settings change; no React state is set here
  useEffect(() => {
    mapRef.current?.fitBounds(frameOutline.bbox, { ...fitOptions, duration: 400 });
  }, [frameOutline.bbox]);

  // Swap the style buildings for the printable ones once the style is loaded
  useEffect(() => {
    const map = mapRef.current?.getMap();

    if (!styleLoaded || !map) {
      return;
    }

    SetStyleBuildingsVisible(map, !buildingsEnabled);
  }, [styleLoaded, buildingsEnabled]);

  return (
    <div className="h-[60vh] min-h-80 overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
      <MapView
        ref={mapRef}
        mapStyle={mapStyleUrl}
        initialViewState={{
          bounds: frameOutline.bbox,
          fitBoundsOptions: fitOptions,
        }}
        attributionControl={false}
        onLoad={() => setStyleLoaded(true)}
        style={{ width: "100%", height: "100%" }}
      >
        <NavigationControl position="top-right" />
        <AttributionControl compact={false} />
        <Source id="frame" type="geojson" data={frameOutline}>
          <Layer
            id="frame-fill"
            type="fill"
            paint={{ "fill-color": "#1d4ed8", "fill-opacity": 0.08 }}
          />
          <Layer
            id="frame-line"
            type="line"
            paint={{ "line-color": "#1d4ed8", "line-width": 2 }}
          />
        </Source>
        {buildingsEnabled && buildings && (
          <Source
            id="buildings"
            type="geojson"
            data={buildings}
            attribution={T("attribution.osmBuildings")}
          >
            {/* Opaque, so a tower drawn over its block does not show darker */}
            <Layer
              id="buildings-fill"
              type="fill"
              beforeId="frame-line"
              paint={{ "fill-color": buildingColor, "fill-opacity": 1 }}
            />
            <Layer
              id="buildings-line"
              type="line"
              beforeId="frame-line"
              paint={{ "line-color": "#525252", "line-width": 0.5 }}
            />
          </Source>
        )}
        <Source id="route" type="geojson" data={route}>
          <Layer
            id="route-casing"
            type="line"
            layout={{ "line-join": "round", "line-cap": "round" }}
            paint={{ "line-color": "#ffffff", "line-width": 6 }}
          />
          <Layer
            id="route-line"
            type="line"
            layout={{ "line-join": "round", "line-cap": "round" }}
            paint={{ "line-color": "#d32f2f", "line-width": 3 }}
          />
        </Source>
      </MapView>
    </div>
  );
}
