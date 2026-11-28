import type { BufferGeometry } from "three";
import type { LonLat } from "@/types/api";

type Point = [number, number];

const earthRadiusM = 6371008.8;
const fallbackSideM = 30;

/**
 * Outline of a model seen from above, in its own units, centered on the
 * center of its XY box: the convex hull of its vertices, and the longest
 * side of the XY box.
 */
export interface ModelOutline {
  hull: Point[];
  longestSide: number;
}

/**
 * The model footprint drawn on the map to match the rotation by eye: the
 * outline ring, and a line from the center toward the model's +Y side.
 */
export interface MapOutline {
  ring: LonLat[];
  front: LonLat[];
}

/**
 * Convex hull of points (monotone chain), counter-clockwise, open.
 */
function ConvexHull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const Cross = (o: Point, a: Point, b: Point) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Point[] = [];
  const upper: Point[] = [];

  for (const point of sorted) {
    while (lower.length >= 2 && Cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) {
      lower.pop();
    }

    lower.push(point);
  }

  for (const point of sorted.reverse()) {
    while (upper.length >= 2 && Cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) {
      upper.pop();
    }

    upper.push(point);
  }

  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/**
 * Outline of a loaded STL geometry (see `ModelOutline`).
 */
export function BuildModelOutline(geometry: BufferGeometry): ModelOutline {
  const positions = geometry.getAttribute("position");
  const unique = new Map<string, Point>();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index);
    const y = positions.getY(index);

    unique.set(`${x},${y}`, [x, y]);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const hull = ConvexHull(
    [...unique.values()].map(([x, y]): Point => [x - centerX, y - centerY]),
  );

  return { hull, longestSide: Math.max(maxX - minX, maxY - minY) };
}

/**
 * Local meters (x east, y north) of a point around an origin.
 */
function ToMeters([lon, lat]: LonLat, [lon0, lat0]: LonLat): Point {
  const radians = Math.PI / 180;

  return [
    (lon - lon0) * radians * earthRadiusM * Math.cos(lat0 * radians),
    (lat - lat0) * radians * earthRadiusM,
  ];
}

/**
 * The point at local meters around an origin.
 */
function ToLonLat([x, y]: Point, [lon0, lat0]: LonLat): LonLat {
  const degrees = 180 / Math.PI;

  return [
    lon0 + (x / (earthRadiusM * Math.cos((lat0 * Math.PI) / 180))) * degrees,
    lat0 + (y / earthRadiusM) * degrees,
  ];
}

/**
 * Area centroid of a closed or open lon/lat ring (the vertex mean when the
 * ring has no area).
 */
export function RingCenter(ring: LonLat[]): LonLat {
  const origin = ring[0];
  const points = ring.map((point) => ToMeters(point, origin));
  let twiceArea = 0;
  let x = 0;
  let y = 0;

  for (let index = 0; index < points.length; index++) {
    const [ax, ay] = points[index];
    const [bx, by] = points[(index + 1) % points.length];
    const cross = ax * by - bx * ay;

    twiceArea += cross;
    x += (ax + bx) * cross;
    y += (ay + by) * cross;
  }

  if (Math.abs(twiceArea) < 1e-9) {
    const meanX = points.reduce((sum, point) => sum + point[0], 0) / points.length;
    const meanY = points.reduce((sum, point) => sum + point[1], 0) / points.length;

    return ToLonLat([meanX, meanY], origin);
  }

  return ToLonLat([x / (3 * twiceArea), y / (3 * twiceArea)], origin);
}

/**
 * Longest side of the east-west / north-south box of a ring, in meters.
 */
export function RingLongestSideMeters(ring: LonLat[]): number {
  const points = ring.map((point) => ToMeters(point, ring[0]));
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);

  return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
}

/**
 * The model outline on the map: scaled so its longest side matches
 * `sideMeters` (30 m when unknown), turned clockwise by `rotationDeg` and
 * centered on `center`. This only helps match the rotation; the printed
 * size is fixed in mm.
 */
export function PlaceModelOutline(
  outline: ModelOutline,
  center: LonLat,
  rotationDeg: number,
  sideMeters: number | null,
): MapOutline {
  const scale = (sideMeters && sideMeters > 0 ? sideMeters : fallbackSideM) / outline.longestSide;
  const angle = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  // Clockwise seen from above (x east, y north)
  const Turn = ([x, y]: Point): LonLat =>
    ToLonLat([(x * cos + y * sin) * scale, (-x * sin + y * cos) * scale], center);
  const ring = outline.hull.map(Turn);

  return {
    ring: [...ring, ring[0]],
    front: [center, Turn([0, outline.longestSide * 0.6])],
  };
}
