"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import { Shape, Vector2, type BufferGeometry } from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { ErrorNotice } from "@/components/common/ErrorNotice";
import { LoadingIndicator } from "@/components/common/LoadingIndicator";
import { FetchModelFile } from "@/lib/apiClient";
import { GetErrorWordingKey } from "@/lib/errorWording";
import { BuildUnitFrameOutline } from "@/lib/frameShape";
import type { FrameShape, ModelPartRole } from "@/types/api";

/**
 * One part to show: its STL URL and color.
 */
export interface PreviewPart {
  role: ModelPartRole;
  url: string;
  color: string;
}

/**
 * A loaded part. Its color comes from the current props.
 */
interface LoadedPart {
  role: ModelPartRole;
  geometry: BufferGeometry;
}

type PreviewState =
  | { status: "loading" }
  | { status: "error"; errorKey: string }
  | { status: "ready"; parts: LoadedPart[] };

const plinthHeightMm = 8;
const plinthMarginRatio = 0.06;

/**
 * 3D preview of a generated model. Each part (terrain, route, …) is loaded from
 * its own STL and shown in its color; all parts share one coordinate frame.
 * The model sits on a plinth in the base color, in the same shape as the frame
 * (preview only; the real base is separate).
 * Give it a new `key` per model so state resets without setting state in an effect.
 */
export function ModelPreview({
  parts,
  baseColor,
  sizeMm,
  shape,
}: {
  parts: PreviewPart[];
  baseColor: string;
  sizeMm: number;
  shape: FrameShape;
}) {
  const [previewState, setPreviewState] = useState<PreviewState>({ status: "loading" });
  const plinthShape = useMemo(() => {
    const plinthSize = sizeMm * (1 + plinthMarginRatio * 2);

    return new Shape(
      BuildUnitFrameOutline(shape).map(([x, y]) => new Vector2(x * plinthSize, y * plinthSize)),
    );
  }, [shape, sizeMm]);

  // Reload only when the files change (compared by value; the parent builds a
  // new array on every render). A color change only re-renders.
  const filesKey = JSON.stringify(parts.map(({ role, url }) => ({ role, url })));
  const colorByRole = new Map(parts.map((part) => [part.role, part.color]));

  // Download and parse every STL; state is set only in promise callbacks
  useEffect(() => {
    let cancelled = false;
    let loaded: LoadedPart[] = [];
    const requested = JSON.parse(filesKey) as Array<Omit<PreviewPart, "color">>;

    Promise.all(requested.map((part) => FetchModelFile(part.url))).then(
      (buffers) => {
        const loader = new STLLoader();

        loaded = requested.map((part, index) => ({
          role: part.role,
          geometry: loader.parse(buffers[index]),
        }));

        if (cancelled) {
          loaded.forEach((part) => part.geometry.dispose());

          return;
        }

        setPreviewState({ status: "ready", parts: loaded });
      },
      (error: unknown) => {
        if (!cancelled) {
          setPreviewState({ status: "error", errorKey: GetErrorWordingKey(error) });
        }
      },
    );

    return () => {
      cancelled = true;
      loaded.forEach((part) => part.geometry.dispose());
    };
  }, [filesKey]);

  if (previewState.status === "loading") {
    return <LoadingIndicator />;
  }

  if (previewState.status === "error") {
    return <ErrorNotice wordingKey={previewState.errorKey} />;
  }

  return (
    <div className="h-[50vh] min-h-72 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900">
      <Canvas
        frameloop="demand"
        camera={{
          position: [0, sizeMm * 0.9, sizeMm * 1.1],
          fov: 40,
          near: 0.1,
          far: sizeMm * 20,
        }}
      >
        <ambientLight intensity={0.6} />
        <directionalLight position={[sizeMm, sizeMm * 2, sizeMm]} intensity={1.6} />
        <directionalLight position={[-sizeMm, sizeMm, -sizeMm]} intensity={0.4} />

        {/* STL is Z-up; three.js is Y-up. North points away from the camera. */}
        <group rotation={[-Math.PI / 2, 0, 0]}>
          {previewState.parts.map((part) => (
            <mesh key={part.role} geometry={part.geometry}>
              <meshStandardMaterial color={colorByRole.get(part.role) ?? baseColor} flatShading />
            </mesh>
          ))}
          <mesh position={[0, 0, -plinthHeightMm - 0.05]}>
            <extrudeGeometry args={[plinthShape, { depth: plinthHeightMm, bevelEnabled: false }]} />
            <meshStandardMaterial color={baseColor} />
          </mesh>
        </group>

        <OrbitControls makeDefault />
      </Canvas>
    </div>
  );
}
