"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useMemo } from "react";
import type { BufferGeometry } from "three";

const viewSize = 10;

/**
 * 3D preview of a landmark model, scaled so its longest side is 10 units,
 * standing on its lowest point and turned clockwise by `rotationDeg` seen
 * from above. North points away from the camera (the STL is Z-up), so at 0°
 * the model's +Y side faces away from the camera.
 */
export function StlPreview({
  geometry,
  rotationDeg,
}: {
  geometry: BufferGeometry;
  rotationDeg: number;
}) {
  // Center on the XY box, bottom at z = 0, longest side 10 units
  const placement = useMemo(() => {
    geometry.computeBoundingBox();

    const box = geometry.boundingBox;

    if (!box) {
      return { scale: 1, offset: [0, 0, 0] as [number, number, number] };
    }

    const scale =
      viewSize / Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z, 1e-9);

    return {
      scale,
      offset: [
        -((box.min.x + box.max.x) / 2) * scale,
        -((box.min.y + box.max.y) / 2) * scale,
        -box.min.z * scale,
      ] as [number, number, number],
    };
  }, [geometry]);

  return (
    <div className="h-72 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900">
      <Canvas frameloop="demand" camera={{ position: [0, 9, 14], fov: 40, near: 0.1, far: 200 }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[10, 20, 10]} intensity={1.6} />
        <directionalLight position={[-10, 10, -10]} intensity={0.4} />

        {/* Z-up to Y-up; then clockwise seen from above is a negative turn about Z */}
        <group rotation={[-Math.PI / 2, 0, 0]}>
          <group rotation={[0, 0, (-rotationDeg * Math.PI) / 180]}>
            <mesh geometry={geometry} position={placement.offset} scale={placement.scale}>
              <meshStandardMaterial color="#d4d4d8" flatShading />
            </mesh>
          </group>
          <gridHelper args={[viewSize * 1.6, 8]} rotation={[Math.PI / 2, 0, 0]} />
        </group>

        <OrbitControls makeDefault />
      </Canvas>
    </div>
  );
}
