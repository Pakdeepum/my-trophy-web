'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import { setWorkerUrl } from 'maplibre-gl';
import MapView, {
  AttributionControl,
  Layer,
  NavigationControl,
  Source,
} from 'react-map-gl/maplibre';
import type { RouteFeature } from '@/types/api';

// maplibre-gl 6 builds the worker URL next to its own module URL, which breaks
// after bundling. The worker is copied to public/ by scripts/copy-maplibre-worker.mjs.
setWorkerUrl('/maplibre-gl-worker.mjs');

const mapStyleUrl = 'https://tiles.openfreemap.org/styles/liberty';

/**
 * Map with the GPX route drawn on top, fitted to the route bbox.
 * OpenFreeMap style supplies the OpenStreetMap / OpenMapTiles attribution.
 */
export function RouteMap({ route }: { route: RouteFeature }) {
  return (
    <div className="h-[60vh] min-h-80 overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
      <MapView
        mapStyle={mapStyleUrl}
        initialViewState={{
          bounds: route.bbox,
          fitBoundsOptions: { padding: 48, maxZoom: 16 },
        }}
        attributionControl={false}
        style={{ width: '100%', height: '100%' }}
      >
        <NavigationControl position="top-right" />
        <AttributionControl compact={false} />
        <Source id="route" type="geojson" data={route}>
          <Layer
            id="route-casing"
            type="line"
            layout={{ 'line-join': 'round', 'line-cap': 'round' }}
            paint={{ 'line-color': '#ffffff', 'line-width': 6 }}
          />
          <Layer
            id="route-line"
            type="line"
            layout={{ 'line-join': 'round', 'line-cap': 'round' }}
            paint={{ 'line-color': '#d32f2f', 'line-width': 3 }}
          />
        </Source>
      </MapView>
    </div>
  );
}
