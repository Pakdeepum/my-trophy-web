import { LandmarkModelManager } from "@/components/landmark-models/LandmarkModelManager";

/**
 * Landmark models: upload 3D models and pick the building each one prints
 * in place of.
 */
export default function LandmarkModelsPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8">
      <LandmarkModelManager />
    </main>
  );
}
