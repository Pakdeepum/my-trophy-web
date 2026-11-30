"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ErrorNotice } from "@/components/common/ErrorNotice";
import { LoadingIndicator } from "@/components/common/LoadingIndicator";
import { GenerateSection } from "@/components/editor/GenerateSection";
import { AreaForm } from "@/components/forms/AreaForm";
import { BuildingsForm } from "@/components/forms/BuildingsForm";
import { RoadsForm } from "@/components/forms/RoadsForm";
import { ColorForm } from "@/components/forms/ColorForm";
import { FrameForm } from "@/components/forms/FrameForm";
import { PlateForm } from "@/components/forms/PlateForm";
import { BuildingsStatus } from "@/components/map/BuildingsStatus";
import { useWording } from "@/components/wording/WordingProvider";
import {
  ApiError,
  GetFilaments,
  GetProject,
  GetProjectRoute,
  UpdateProject,
} from "@/lib/apiClient";
import { GetErrorWordingKey } from "@/lib/errorWording";
import { FormatCount, FormatDistanceKm } from "@/lib/format";
import { useBuildingLayer } from "@/lib/useBuildingLayer";
import type { Filament, ProjectChanges, ProjectView, RouteFeature } from "@/types/api";

// maplibre needs the browser; load it on the client only (also code-splits it)
const RouteMap = dynamic(
  () => import("@/components/map/RouteMap").then((module) => module.RouteMap),
  { ssr: false, loading: () => <LoadingIndicator /> },
);

type EditorState =
  | { status: "loading" }
  | { status: "notFound" }
  | { status: "error"; errorKey: string }
  | { status: "ready"; project: ProjectView; route: RouteFeature; filaments: Filament[] };

/**
 * Project editor: summary, map with frame outline, padding and buildings,
 * frame and exaggeration settings, nameplate text, colors, then generate and
 * download.
 */
export function ProjectEditor({ projectId }: { projectId: string }) {
  const { T, language } = useWording();
  const [editorState, setEditorState] = useState<EditorState>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsErrorKey, setSettingsErrorKey] = useState<string | null>(null);
  const buildingLayer = useBuildingLayer(
    editorState.status === "ready" ? editorState.project : null,
  );

  // Load project, route and filament catalog in parallel; state is set only in promise callbacks
  useEffect(() => {
    let cancelled = false;

    Promise.all([GetProject(projectId), GetProjectRoute(projectId), GetFilaments()]).then(
      ([project, route, filaments]) => {
        if (!cancelled) {
          setEditorState({ status: "ready", project, route, filaments });
        }
      },
      (error: unknown) => {
        if (cancelled) {
          return;
        }

        const notFound =
          error instanceof ApiError && (error.status === 404 || error.status === 400);

        setEditorState(
          notFound
            ? { status: "notFound" }
            : { status: "error", errorKey: GetErrorWordingKey(error) },
        );
      },
    );

    return () => {
      cancelled = true;
    };
  }, [projectId, reloadKey]);

  /**
   * Load again after an error.
   */
  function HandleRetry() {
    setEditorState({ status: "loading" });
    setReloadKey((key) => key + 1);
  }

  /**
   * Save settings and show the updated project (new outline, new area).
   */
  async function HandleSaveSettings(changes: ProjectChanges) {
    setSavingSettings(true);
    setSettingsErrorKey(null);

    try {
      const project = await UpdateProject(projectId, changes);

      setEditorState((current) =>
        current.status === "ready" ? { ...current, project } : current,
      );
    } catch (error) {
      setSettingsErrorKey(GetErrorWordingKey(error));
    } finally {
      setSavingSettings(false);
    }
  }

  const backLink = (
    <Link href="/" className="text-sm text-zinc-500 hover:underline">
      ← {T("editor.back")}
    </Link>
  );

  if (editorState.status === "loading") {
    return <LoadingIndicator />;
  }

  if (editorState.status === "notFound") {
    return (
      <div className="flex flex-col gap-4">
        {backLink}
        <ErrorNotice wordingKey="error.projectNotFound" />
      </div>
    );
  }

  if (editorState.status === "error") {
    return (
      <div className="flex flex-col gap-4">
        {backLink}
        <ErrorNotice wordingKey={editorState.errorKey} onRetry={HandleRetry} />
      </div>
    );
  }

  const { project, route, filaments } = editorState;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        {backLink}
        <h1 className="text-2xl font-semibold">{project.name}</h1>
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
          <div className="flex gap-1">
            <dt>{T("project.sourceFile")}:</dt>
            <dd>{project.routeSummary.originalName}</dd>
          </div>
          <div className="flex gap-1">
            <dt>{T("project.distance")}:</dt>
            <dd>
              {FormatDistanceKm(project.routeSummary.distanceMeters, language)}{" "}
              {T("unit.km")}
            </dd>
          </div>
          <div className="flex gap-1">
            <dt>{T("project.points")}:</dt>
            <dd>{FormatCount(project.routeSummary.pointCount, language)}</dd>
          </div>
        </dl>
      </div>

      {settingsErrorKey && <ErrorNotice wordingKey={settingsErrorKey} />}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{T("editor.section.map")}</h2>
        <RouteMap
          route={route}
          frameOutline={project.frameOutline}
          buildingsEnabled={project.buildings.enabled}
          buildings={
            buildingLayer.state.status === "ready" ? buildingLayer.state.layer : null
          }
          buildingColor={project.palette.buildings.hex}
        />
        <BuildingsStatus state={buildingLayer.state} onRetry={buildingLayer.Retry} />
        <AreaForm
          key={project.updatedAt}
          paddingPct={project.area.paddingPct}
          frameOutline={project.frameOutline}
          saving={savingSettings}
          onSave={HandleSaveSettings}
        />
        <BuildingsForm
          key={`buildings-${project.updatedAt}`}
          project={project}
          saving={savingSettings}
          onSave={HandleSaveSettings}
        />
        <RoadsForm
          key={`roads-${project.updatedAt}`}
          project={project}
          saving={savingSettings}
          onSave={HandleSaveSettings}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{T("editor.section.frame")}</h2>
        <FrameForm
          key={project.updatedAt}
          project={project}
          saving={savingSettings}
          onSave={HandleSaveSettings}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{T("editor.section.plate")}</h2>
        <PlateForm
          key={`plate-${project.updatedAt}`}
          project={project}
          saving={savingSettings}
          onSave={HandleSaveSettings}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{T("editor.section.colors")}</h2>
        <ColorForm
          key={project.updatedAt}
          project={project}
          filaments={filaments}
          saving={savingSettings}
          onSave={HandleSaveSettings}
        />
      </section>

      <GenerateSection project={project} settingsSaving={savingSettings} />
    </div>
  );
}
