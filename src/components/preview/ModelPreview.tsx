'use client';

import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import { Shape, Vector2, type BufferGeometry } from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { ErrorNotice } from '@/components/common/ErrorNotice';
import { LoadingIndicator } from '@/components/common/LoadingIndicator';
import { FetchModelFile } from '@/lib/apiClient';
import { GetErrorWordingKey } from '@/lib/errorWording';
import { BuildUnitFrameOutline } from '@/lib/frameShape';
import type { FrameShape } from '@/types/api';

type PreviewState =
  | { status: 'loading' }
  | { status: 'error'; errorKey: string }
  | { status: 'ready'; geometry: BufferGeometry };

const plinthHeightMm = 8;
const plinthMarginRatio = 0.06;

/**
 * 3D preview of a generated STL. The terrain piece uses the terrain color and
 * sits on a plinth in the base color, in the same shape as the frame
 * (preview only; the real base is separate).
 * Give it a new `key` per model so state resets without setting state in an effect.
 */
export function ModelPreview({
  stlUrl,
  bodyColor,
  baseColor,
  sizeMm,
  shape,
}: {
  stlUrl: string;
  bodyColor: string;
  baseColor: string;
  sizeMm: number;
  shape: FrameShape;
}) {
  const [previewState, setPreviewState] = useState<PreviewState>({ status: 'loading' });
  const plinthShape = useMemo(() => {
    const plinthSize = sizeMm * (1 + plinthMarginRatio * 2);

    return new Shape(
      BuildUnitFrameOutline(shape).map(
        ([x, y]) => new Vector2(x * plinthSize, y * plinthSize),
      ),
    );
  }, [shape, sizeMm]);

  // Download and parse the STL; state is set only in promise callbacks
  useEffect(() => {
    let cancelled = false;
    let loaded: BufferGeometry | null = null;

    FetchModelFile(stlUrl).then(
      (buffer) => {
        const geometry = new STLLoader().parse(buffer);

        loaded = geometry;

        if (cancelled) {
          geometry.dispose();

          return;
        }

        setPreviewState({ status: 'ready', geometry });
      },
      (error: unknown) => {
        if (!cancelled) {
          setPreviewState({ status: 'error', errorKey: GetErrorWordingKey(error) });
        }
      },
    );

    return () => {
      cancelled = true;
      loaded?.dispose();
    };
  }, [stlUrl]);

  if (previewState.status === 'loading') {
    return <LoadingIndicator />;
  }

  if (previewState.status === 'error') {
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
          <mesh geometry={previewState.geometry}>
            <meshStandardMaterial color={bodyColor} flatShading />
          </mesh>
          <mesh position={[0, 0, -plinthHeightMm - 0.05]}>
            <extrudeGeometry
              args={[plinthShape, { depth: plinthHeightMm, bevelEnabled: false }]}
            />
            <meshStandardMaterial color={baseColor} />
          </mesh>
        </group>

        <OrbitControls makeDefault />
      </Canvas>
    </div>
  );
}
