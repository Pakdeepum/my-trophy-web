"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { setWorkerUrl } from "maplibre-gl";
import { useEffect, useRef } from "react";
import MapView, {
  AttributionControl,
  Layer,
  NavigationControl,
  Source,
  type MapRef,
} from "react-map-gl/maplibre";
import type { FrameOutlineFeature, RouteFeature } from "@/types/api";

// maplibre-gl 6 builds the worker URL next to its own module URL, which breaks
// after bundling. The worker is copied to public/ by scripts/copy-maplibre-worker.mjs.
setWorkerUrl("/maplibre-gl-worker.mjs");

const mapStyleUrl = "https://tiles.openfreemap.org/styles/liberty";
const fitOptions = { padding: 48, maxZoom: 16 };

/**
 * Map with the frame outline (from the backend) and the GPX route on top.
 * The view fits the outline and refits when the outline changes.
 * OpenFreeMap style supplies the OpenStreetMap / OpenMapTiles attribution.
 */
export function RouteMap({
  route,
  frameOutline,
}: {
  route: RouteFeature;
  frameOutline: FrameOutlineFeature;
}) {
  const mapRef = useRef<MapRef>(null);

  // Refit after a settings change; no React state is set here
  useEffect(() => {
    mapRef.current?.fitBounds(frameOutline.bbox, { ...fitOptions, duration: 400 });
  }, [frameOutline.bbox]);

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
