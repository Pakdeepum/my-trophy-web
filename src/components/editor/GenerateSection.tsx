'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { ErrorNotice } from '@/components/common/ErrorNotice';
import { LoadingIndicator } from '@/components/common/LoadingIndicator';
import { GenerationChecklist } from '@/components/editor/GenerationChecklist';
import { useWording } from '@/components/wording/WordingProvider';
import {
  GenerateModel,
  GetGenerationProgress,
  GetModelFileUrl,
  GetPlateFileUrl,
  ListModels,
} from '@/lib/apiClient';
import { GetErrorWordingKey } from '@/lib/errorWording';
import { FormatCount, FormatDateTime, FormatDecimal } from '@/lib/format';
import { PartColor } from '@/lib/partColors';
import type {
  GenerationStepState,
  ModelPartRole,
  ModelRecord,
  ProjectView,
  SlotPalette,
} from '@/types/api';

// three.js needs the browser; load the preview on the client only (also code-splits it)
const ModelPreview = dynamic(
  () => import('@/components/preview/ModelPreview').then((module) => module.ModelPreview),
  { ssr: false, loading: () => <LoadingIndicator /> },
);

const terrainTilesAttributionUrl =
  'https://github.com/tilezen/joerd/blob/master/docs/attribution.md';
const osmCopyrightUrl = 'https://www.openstreetmap.org/copyright';
const worldCoverUrl = 'https://esa-worldcover.org/';

// How often the checklist asks the gateway for the progress while generating
const progressPollMs = 1000;

type ModelState =
  | { status: 'loading' }
  | { status: 'error'; errorKey: string }
  | { status: 'ready'; model: ModelRecord | null };

/**
 * A part as shown: its file role, every role it prints, and its color.
 */
interface ShownPart {
  role: ModelPartRole;
  members: ModelPartRole[];
  color: string;
}

/**
 * Parts of a model with the colors stored in the model. Models from before
 * P4 only have the body (shown in the current terrain filament color); parts
 * from before P5.3 have no members (each prints its own role).
 */
function ModelParts(model: ModelRecord, palette: SlotPalette): ShownPart[] {
  if (!model.parts) {
    return [{ role: 'body', members: ['body'], color: PartColor('body', palette) }];
  }

  return model.parts.map((part) => ({
    role: part.role,
    members: part.members ?? [part.role],
    color: part.color,
  }));
}

/**
 * True when the model has a file with this role and format.
 */
function HasFile(model: ModelRecord, role: string, format: string): boolean {
  return model.files.some((file) => file.role === role && file.format === format);
}

/**
 * Generate a model, show the latest one in 3D, and offer the downloads.
 * Models from nameplate N5 on: piece 3MF (no base), piece STL (all parts in
 * one file), base 3MF, STL ZIP (with the nameplate STLs when the project has
 * text that fits) and the GLB scene for Blender. Older models: 3MF (with the
 * base) and STL ZIP; models from before P4 only have the body STL.
 * Parts show the colors stored in the model; a part printed with one
 * filament for several roles is named after all of them ("Water + Route").
 * Older models are kept; a hint shows when settings changed after the model.
 */
export function GenerateSection({
  project,
  settingsSaving,
}: {
  project: ProjectView;
  settingsSaving: boolean;
}) {
  const { T, language } = useWording();
  const [modelState, setModelState] = useState<ModelState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [generateErrorKey, setGenerateErrorKey] = useState<string | null>(null);
  const [progressSteps, setProgressSteps] = useState<GenerationStepState[]>([]);
  const pollTimerRef = useRef<number | null>(null);

  // Stop polling the progress when the section unmounts mid-generation
  useEffect(() => {
    return () => {
      if (pollTimerRef.current !== null) {
        window.clearInterval(pollTimerRef.current);
      }
    };
  }, []);

  // Load the latest model; state is set only in promise callbacks
  useEffect(() => {
    let cancelled = false;

    ListModels(project.id).then(
      (models) => {
        if (!cancelled) {
          setModelState({ status: 'ready', model: models[0] ?? null });
        }
      },
      (error: unknown) => {
        if (!cancelled) {
          setModelState({ status: 'error', errorKey: GetErrorWordingKey(error) });
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [project.id, reloadKey]);

  /**
   * Load the model list again after an error.
   */
  function HandleRetry() {
    setModelState({ status: 'loading' });
    setReloadKey((key) => key + 1);
  }

  /**
   * Generate a new model and show it. While the request is pending, the
   * checklist polls the progress every second. Answers that arrive after the
   * request settled are ignored, and so are poll errors: the request's own
   * error is the one shown. On failure the checklist is hidden.
   */
  async function HandleGenerate() {
    let settled = false;

    /**
     * Ask for the progress once and show its rows.
     */
    function Poll() {
      GetGenerationProgress(project.id).then(
        (progress) => {
          if (!settled && progress.running) {
            setProgressSteps(progress.steps);
          }
        },
        () => {},
      );
    }

    setGenerating(true);
    setGenerateErrorKey(null);
    setProgressSteps([]);
    pollTimerRef.current = window.setInterval(Poll, progressPollMs);

    try {
      const model = await GenerateModel(project.id);

      setModelState({ status: 'ready', model });
    } catch (error) {
      setGenerateErrorKey(GetErrorWordingKey(error));
    } finally {
      settled = true;

      if (pollTimerRef.current !== null) {
        window.clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }

      setGenerating(false);
      setProgressSteps([]);
    }
  }

  const model = modelState.status === 'ready' ? modelState.model : null;

  // A model is outdated when its settings hash differs from the project's current one
  const outdated = model !== null && model.configHash !== project.configHash;

  // The files of an expired model were removed: no preview or downloads
  const expired = model?.status === 'expired';
  const parts = model ? ModelParts(model, project.palette) : [];
  const printedRoles = parts.flatMap((part) => part.members);
  const routeMissing = model?.parts !== undefined && !printedRoles.includes('route');
  const buildingsMissing = model?.stats.buildingCount === 0;
  const hasBuildings = printedRoles.includes('buildings');
  const roadsMissing = model?.stats.roadCount === 0;
  const minorRoadsTooDense = model?.stats.minorRoads === 'tooDense';
  const manyTriangles = model?.stats.manyTriangles === true;
  const hasRoads = printedRoles.includes('roads');
  const hasBundles = model !== null && HasFile(model, 'model', '3mf') && HasFile(model, 'parts', 'zip');

  // From nameplate N5 on: the model 3MF has no base, the base has its own 3MF
  const hasSeparateBase = model !== null && hasBundles && HasFile(model, 'base', '3mf');

  // The nameplate shows on the rim when the saved text fits and the model has
  // the project's shape and size (the plate files follow the project's frame)
  const showPlate =
    model !== null &&
    model.base !== undefined &&
    HasFile(model, 'base', 'stl') &&
    project.plateFits &&
    project.plate.lines.some((line) => line.trim() !== '') &&
    model.stats.shape === project.frame.shape &&
    model.stats.sizeMm === project.frame.sizeMm;

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{T('editor.section.generate')}</h2>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={HandleGenerate}
          disabled={generating || settingsSaving || modelState.status === 'loading'}
          className="rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {model ? T('generate.again') : T('generate.button')}
        </button>

        {generating && (
          <span className="flex items-center gap-2 text-sm text-zinc-500" role="status">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-700" />
            {T('generate.running')}
          </span>
        )}
      </div>

      {generating && progressSteps.length > 0 && <GenerationChecklist steps={progressSteps} />}

      {generateErrorKey && <ErrorNotice wordingKey={generateErrorKey} />}

      {modelState.status === 'loading' && <LoadingIndicator />}

      {modelState.status === 'error' && (
        <ErrorNotice wordingKey={modelState.errorKey} onRetry={HandleRetry} />
      )}

      {modelState.status === 'ready' && !model && (
        <p className="text-zinc-500">{T('generate.empty')}</p>
      )}

      {model && (
        <div className="flex flex-col gap-4">
          {expired && (
            <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
              {T('generate.expired')}
            </p>
          )}

          {outdated && (
            <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
              {T('generate.outdated')}
            </p>
          )}

          {routeMissing && (
            <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
              {T('generate.routeMissing')}
            </p>
          )}

          {buildingsMissing && (
            <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
              {T('generate.buildingsMissing')}
            </p>
          )}

          {roadsMissing && (
            <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
              {T('generate.roadsMissing')}
            </p>
          )}

          {minorRoadsTooDense && (
            <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
              {T('generate.minorRoadsTooDense')}
            </p>
          )}

          {manyTriangles && (
            <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
              {T('generate.manyTriangles')}
            </p>
          )}

          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
            <div className="flex gap-1">
              <dt>{T('generate.shape')}:</dt>
              <dd>{T(`frame.shape.${model.stats.shape ?? 'square'}`)}</dd>
            </div>
            <div className="flex gap-1">
              <dt>{T('generate.size')}:</dt>
              <dd>
                {FormatDecimal(model.stats.widthMm ?? model.stats.sizeMm, language, 1)} ×{' '}
                {FormatDecimal(model.stats.depthMm ?? model.stats.sizeMm, language, 1)}{' '}
                {T('unit.mm')}
              </dd>
            </div>
            <div className="flex gap-1">
              <dt>{T('generate.height')}:</dt>
              <dd>
                {FormatDecimal(model.stats.heightMm, language, 1)} {T('unit.mm')}
              </dd>
            </div>
            <div className="flex gap-1">
              <dt>{T('generate.exaggeration')}:</dt>
              <dd>×{FormatDecimal(model.stats.exaggeration, language, 2)}</dd>
            </div>
            {model.base && (
              <div className="flex gap-1">
                <dt>{T('generate.base')}:</dt>
                <dd>
                  {FormatDecimal(model.base.widthMm, language, 1)} ×{' '}
                  {FormatDecimal(model.base.depthMm, language, 1)} ×{' '}
                  {FormatDecimal(model.base.heightMm, language, 1)} {T('unit.mm')}
                </dd>
              </div>
            )}
            {model.stats.routeLengthMm !== undefined && (
              <div className="flex gap-1">
                <dt>{T('generate.routeLength')}:</dt>
                <dd>
                  {FormatDecimal(model.stats.routeLengthMm, language, 1)} {T('unit.mm')}
                </dd>
              </div>
            )}
            {model.stats.buildingCount !== undefined && (
              <div className="flex gap-1">
                <dt>{T('generate.buildingCount')}:</dt>
                <dd>{FormatCount(model.stats.buildingCount, language)}</dd>
              </div>
            )}
            {(model.stats.landmarkModelCount ?? 0) > 0 && (
              <div className="flex gap-1">
                <dt>{T('generate.landmarkModelCount')}:</dt>
                <dd>{FormatCount(model.stats.landmarkModelCount ?? 0, language)}</dd>
              </div>
            )}
            {model.stats.roadCount !== undefined && (
              <div className="flex gap-1">
                <dt>{T('generate.roadCount')}:</dt>
                <dd>{FormatCount(model.stats.roadCount, language)}</dd>
              </div>
            )}
            {model.stats.waterwayCount !== undefined && (
              <div className="flex gap-1">
                <dt>{T('generate.waterwayCount')}:</dt>
                <dd>{FormatCount(model.stats.waterwayCount, language)}</dd>
              </div>
            )}
            {model.stats.waterAreaCount !== undefined && (
              <div className="flex gap-1">
                <dt>{T('generate.waterAreaCount')}:</dt>
                <dd>{FormatCount(model.stats.waterAreaCount, language)}</dd>
              </div>
            )}
            <div className="flex gap-1">
              <dt>{T('generate.parts')}:</dt>
              <dd className="flex flex-wrap gap-x-3">
                {parts.map((part) => (
                  <span key={part.role} className="flex items-center gap-1">
                    <span
                      className="inline-block h-3 w-3 rounded-sm border border-zinc-400"
                      style={{ backgroundColor: part.color }}
                    />
                    {part.members.map((member) => T(`part.${member}`)).join(' + ')}
                  </span>
                ))}
              </dd>
            </div>
            <div className="flex gap-1">
              <dt>{T('generate.triangles')}:</dt>
              <dd>{FormatCount(model.triangleCount, language)}</dd>
            </div>
            <div className="flex gap-1">
              <dt>{T('generate.createdAt')}:</dt>
              <dd>{FormatDateTime(model.createdAt, language)}</dd>
            </div>
          </dl>

          {expired ? null : hasSeparateBase ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-3">
                <a
                  href={GetModelFileUrl(model.id, 'model', '3mf')}
                  download
                  className="rounded bg-zinc-900 px-4 py-2 text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
                >
                  {T('generate.downloadBody3mf')}
                </a>
                <a
                  href={GetModelFileUrl(model.id, 'piece', 'stl')}
                  download
                  className="rounded border border-zinc-400 px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  {T('generate.downloadBodyStl')}
                </a>
                <a
                  href={GetModelFileUrl(model.id, 'base', '3mf')}
                  download
                  className="rounded border border-zinc-400 px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  {T('generate.downloadBase3mf')}
                </a>
                <a
                  href={GetModelFileUrl(model.id, 'parts', 'zip')}
                  download
                  className="rounded border border-zinc-400 px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  {T('generate.downloadZip')}
                </a>
                <a
                  href={GetModelFileUrl(model.id, 'scene', 'glb')}
                  download
                  className="rounded border border-zinc-400 px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  {T('generate.downloadGlb')}
                </a>
              </div>
              <p className="text-sm text-zinc-500">{T('generate.downloadHint')}</p>
            </div>
          ) : hasBundles ? (
            <div className="flex flex-wrap gap-3">
              <a
                href={GetModelFileUrl(model.id, 'model', '3mf')}
                download
                className="rounded bg-zinc-900 px-4 py-2 text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
              >
                {T('generate.download3mf')}
              </a>
              <a
                href={GetModelFileUrl(model.id, 'parts', 'zip')}
                download
                className="rounded border border-zinc-400 px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                {T('generate.downloadZip')}
              </a>
            </div>
          ) : (
            <a
              href={GetModelFileUrl(model.id, 'body', 'stl')}
              download
              className="self-start rounded border border-zinc-400 px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              {T('generate.downloadStl')}
            </a>
          )}

          {!expired && (
            <div className="flex flex-col gap-2">
              <h3 className="font-medium">{T('preview.title')}</h3>
              <p className="text-sm text-zinc-500">{T('preview.hint')}</p>
              <ModelPreview
                key={model.id}
                parts={parts.map((part) => ({
                  role: part.role,
                  url: GetModelFileUrl(model.id, part.role, 'stl'),
                  color: part.color,
                }))}
                base={
                  model.base && HasFile(model, 'base', 'stl')
                    ? {
                        url: GetModelFileUrl(model.id, 'base', 'stl'),
                        pocketFloorMm: model.base.pocketFloorMm,
                      }
                    : undefined
                }
                baseColor={project.palette.base.hex}
                plate={
                  showPlate && model.base
                    ? {
                        boardUrl: GetPlateFileUrl(project.id, 'plate-board.stl', project.updatedAt),
                        textUrl: GetPlateFileUrl(project.id, 'plate-text.stl', project.updatedAt),
                        boardColor: project.palette.plate.hex,
                        textColor: project.palette.plateText.hex,
                        rimTopMm: model.base.heightMm,
                      }
                    : undefined
                }
                sizeMm={model.stats.sizeMm}
                shape={model.stats.shape ?? 'square'}
              />
            </div>
          )}
        </div>
      )}

      <p className="flex flex-wrap gap-x-4 text-xs text-zinc-500">
        <a href={terrainTilesAttributionUrl} target="_blank" rel="noreferrer" className="hover:underline">
          {T('attribution.terrainTiles')}
        </a>
        {/* Every model reads WorldCover: water is always its own region */}
        <a href={worldCoverUrl} target="_blank" rel="noreferrer" className="hover:underline">
          {T('attribution.worldCover')}
        </a>
        {hasBuildings && (
          <a href={osmCopyrightUrl} target="_blank" rel="noreferrer" className="hover:underline">
            {T('attribution.osmBuildings')}
          </a>
        )}
        {hasRoads && (
          <a href={osmCopyrightUrl} target="_blank" rel="noreferrer" className="hover:underline">
            {T('attribution.osmRoads')}
          </a>
        )}
      </p>
    </section>
  );
}
