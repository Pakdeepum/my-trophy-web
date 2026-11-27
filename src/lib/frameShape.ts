import type { FrameShape } from "@/types/api";

// Preview-only copy of BuildUnitFrameOutline in MyTrophyService/libs/common/src/frame-outline.ts.
// Keep in sync by hand. The map always uses the backend GeoJSON outline.

export type PlanePoint = [number, number];

const curveSegments = 128;

/**
 * Regular polygon vertices, counter-clockwise, starting at `startDegrees`.
 */
function RegularPolygon(
  count: number,
  radius: number,
  startDegrees: number,
): PlanePoint[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = ((startDegrees + (360 / count) * index) * Math.PI) / 180;

    return [radius * Math.cos(angle), radius * Math.sin(angle)];
  });
}

/**
 * Ellipse vertices, counter-clockwise.
 */
function EllipsePoints(radiusX: number, radiusY: number): PlanePoint[] {
  return Array.from({ length: curveSegments }, (_, index) => {
    const angle = (2 * Math.PI * index) / curveSegments;

    return [radiusX * Math.cos(angle), radiusY * Math.sin(angle)];
  });
}

/**
 * Unit outline of a frame shape: width 1, bounding box centered on (0, 0), y = north.
 */
export function BuildUnitFrameOutline(shape: FrameShape): PlanePoint[] {
  const raw: PlanePoint[] =
    shape === "square"
      ? [
          [-0.5, -0.5],
          [0.5, -0.5],
          [0.5, 0.5],
          [-0.5, 0.5],
        ]
      : shape === "pentagon"
        ? RegularPolygon(5, 1 / (2 * Math.cos(Math.PI / 10)), 90)
        : shape === "hexagon"
          ? RegularPolygon(6, 0.5, 0)
          : shape === "circle"
            ? EllipsePoints(0.5, 0.5)
            : EllipsePoints(0.5, 0.375);
  const ys = raw.map((point) => point[1]);
  const shiftY = (Math.max(...ys) + Math.min(...ys)) / 2;

  return raw.map(([x, y]) => [x, y - shiftY]);
}
