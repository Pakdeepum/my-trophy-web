# MyTrophy (frontend)

Next.js web app for MyTrophy. Read the root `../CLAUDE.md` first for product decisions and coding rules.

## Stack

- Next.js App Router, TypeScript, npm
- Tailwind for styling
- `maplibre-gl` + `react-map-gl` for the map (OpenFreeMap style, no API key)
- `three` + `@react-three/fiber` + `@react-three/drei` for the 3D preview (`STLLoader`, `OrbitControls`)

## Backend

- All calls go to the api-gateway: `http://localhost:4000/api`. Set it in `.env.local` as `NEXT_PUBLIC_API_URL`.
- API types live in `src/types/api.ts`, copied from `MyTrophyService/libs/contracts` for now.
- All HTTP calls go through `src/lib/apiClient.ts`.

## Screens (core functions first)

| Route | Purpose |
|---|---|
| `/` | Project list and GPX upload. A new upload creates a project and opens its editor. |
| `/projects/[id]` | Editor with sections: Map and area, Frame, Colors, Preview, Generate and download. |
| `/landmark-models` | Landmark models: list, upload, edit, delete (menu in the header). |

**Editor flow:**
1. **Map:** show the route. The area auto-fits the route plus a padding % slider. Draw the frame outline GeoJSON returned by the backend. The backend is the single source of truth for the outline. While buildings are on, draw the printable OSM buildings from the backend.
2. **Frame:** shape (pentagon, square, hexagon, circle, ellipse), size (100, 150, 200 mm) and route width (0.4–2.0 mm). Exaggeration: auto, or a manual value.
3. **Buildings and roads:** on/off toggles, the building mode and the nozzle (0.4 or 0.2 mm), under the padding form.
4. **Nameplate:** the text lines of the separate nameplate (1 at 100 mm, 2 at 150 and 200 mm), each with a counter against the backend limit.
5. **Colors:** material (PLA or PETG), one catalog filament per slot (`terrain`, `water`, `forest`, `green`, `urban`, `snow`, route, buildings, roads, base, plate, plateText) and the color limit (4 or 7). The limit counts distinct filaments over the whole print; the base and the nameplate do not count.
6. **Generate:** call the API, then load each STL part in the preview and color it with the color stored in the model. The terrain piece sits in the model's base tray (`base.stl`) shown in the base color (preview only; the printed base has no color).
7. **Download:** models from nameplate N5 on: piece 3MF (no base), piece STL (all parts), base 3MF, STL ZIP (with the nameplate STLs) and GLB for Blender; older models: 3MF and STL ZIP. The nameplate 3MF and STL are in the nameplate section.

## Components

**Built in P1:**
- `src/components/wording/WordingProvider.tsx`, `LanguageSwitch.tsx`
- `src/components/layout/AppHeader.tsx`
- `src/components/common/LoadingIndicator.tsx`, `ErrorNotice.tsx`
- `src/components/projects/GpxUploadForm.tsx`, `ProjectList.tsx`
- `src/components/editor/ProjectEditor.tsx`
- `src/components/map/RouteMap.tsx`

**Built in P2:**
- `src/components/editor/GenerateSection.tsx`: generate button, latest model stats, STL download, Terrain Tiles attribution.
- `src/components/preview/ModelPreview.tsx`:
  - R3F canvas (`frameloop="demand"`) that loads the STL with `three/examples/jsm/loaders/STLLoader.js`.
  - The STL is Z-up, so it is rotated −90° about X (north away from the camera).
  - Mount it with `key={model.id}` so its state resets per model.

**Built in P3:**
- `src/components/forms/AreaForm.tsx`: padding.
- `src/components/forms/FrameForm.tsx`: shape, size, route width (range + number, snapped to 0.1 mm on save), exaggeration (auto or manual).
- Both forms keep a draft state and are mounted with `key={project.updatedAt}`, so they reset after a save with no effects. They save through `UpdateProject` (PATCH).
- `RouteMap` draws `project.frameOutline` (backend GeoJSON) under the route and refits when it changes.
- `src/lib/frameShape.ts`: a preview-only copy of the unit outline math, used for the plinth shape. Keep it in sync with `MyTrophyService/libs/common/src/frame-outline.ts`.

**Built in P4:**
- `ModelPreview` takes `parts: { role, url, color }[]`. It loads one STL per part and colors each. STLs reload only when the files change; a color change only re-renders.
- `src/lib/partColors.ts` (`PartColor`): body uses the terrain color, the route uses the route color, and a terrain type falls back to the terrain color. Changed in P5 (see below).
- `GenerateSection` shows the parts with color swatches and the route length, and offers "Download 3MF" and "Download STL parts (ZIP)". Models from before P4 fall back to the `body.stl` link.
- When a P4 model has no route part, it shows the `generate.routeMissing` notice.

**Built in P4.5 (buildings):**
- `src/lib/useBuildingLayer.ts`: loads `GET /api/projects/:id/buildings` while `project.buildings.enabled`, and again when the area, shape or size changes, or on `Retry`. State is set only in promise callbacks; an answer for an older key shows as loading.
- `RouteMap` draws the layer as a 2D fill (`buildings-fill`, `buildings-line`) under the frame line and the route, in the building color. While buildings are on it hides the style's own building layers (`source-layer: building`), so the map shows only the buildings that print.
- `src/components/map/BuildingsStatus.tsx`: loading, printable / too small / over limit counts, the "area too large" notice (over 40 km), errors with retry, and the ODbL link.
- `src/components/forms/BuildingsForm.tsx`: the on/off toggle (draft + Apply, mounted with a `buildings-${updatedAt}` key).
- `PartColor` gives the buildings part the building color (changed in P5). `GenerateSection` shows the building count, a notice when buildings were on but none printed, and the OSM attribution when the model has a buildings part.
- The first load for an area can take 30–45 s (Overpass queue on the backend).

**Built in P5 (colors, terrain color parts, roads):**
- `src/components/forms/ColorForm.tsx`: material, one filament per color slot, color limit (4 or 7), and the print filaments in use. Slots that share a filament print as one part. A change that puts the project further over its limit cannot be saved (`WorsensColorLimit`). While the material is being changed, the slots are locked and Apply sends only the material and the limit; the backend picks the closest filaments of the new material. Mounted with `key={project.updatedAt}`.
- `src/components/forms/FilamentSelect.tsx`: custom dropdown with color swatches, grouped by brand and product line (a native select cannot show swatches). A slot lists the available filaments of the material, plus its current filament when that is no longer sold.
- `src/components/forms/RoadsForm.tsx`: roads on/off (draft + Apply, mounted with a `roads-${updatedAt}` key), with the same color-limit pre-check. `BuildingsForm` has the pre-check too.
- `src/lib/printColors.ts`: a copy of the backend print color rules (`PrintSlots`, `CountPrintColors`, `ExcessPrintColors`, `WorsensColorLimit`). Keep it in sync with `MyTrophyService/libs/common/src/print-colors.ts`.
- `src/lib/partColors.ts` (`PartColor`): the hex of the slot's catalog filament (the body uses the `terrain` slot). Used only for models from before P4, which have no stored parts.
- `ProjectEditor` loads the catalog with `GetFilaments()` (`GET /api/filaments`) together with the project and the route.
- `GenerateSection` shows each part in its stored color with all member names (for example "Green + Urban"), the road count, a notice when roads were on but none printed, and the ESA WorldCover (always: every model reads it) and OSM roads attributions.
- Color regions and roads show in the 3D preview only, not on the map.

**Built for the nameplate (N4):**
- `ProjectView.plate.lines`, `plateLimits` (one entry per line of the shape and size) and `plateFits`; `ProjectChanges.plate.lines`; `colorSlots` has `plate` and `plateText`; `plateCharacters` and `projectSettingLimits.maxPlateLines` / `maxPlateLineChars` (copies of the backend).
- `src/components/forms/PlateForm.tsx` (editor section `editor.section.plate`, after the frame): one input per line of the size, a `length / limit` counter per line (code points, like the backend), `plate.tooLong`, `plate.badCharacters` with the characters, `plate.lineNotOnSize` for a saved second line after a change to 100 mm, `plate.overLimit` while `plateFits` is false, the placement hint (`plate.placeEdge` or `plate.placeRing`) and `plate.hint`. Apply sends the lines without empty lines at the end; it is disabled while any line is over its limit or has a character the plate cannot print. Mounted with a `plate-${updatedAt}` key.
- `ColorForm` labels the two slots `colors.plate` and `colors.plateText`. `errorWording` maps `INVALID_PLATE_TEXT` to `error.invalidPlateText`.

**Built for the nameplate (N5, downloads):**
- `ModelFileRole` adds `piece` and `scene`, `ModelFileFormat` adds `glb`, `ModelPart.name`, `PlateFileName`; `GetPlateFileUrl(projectId, fileName)` (`/projects/:id/plate/:fileName`).
- `GenerateSection`: a model with `base.3mf` gets 5 links (`generate.downloadBody3mf` model.3mf, `generate.downloadBodyStl` piece.stl, `generate.downloadBase3mf` base.3mf, `generate.downloadZip` parts.zip, `generate.downloadGlb` scene.glb) and `generate.downloadHint`. Older models keep "Download 3MF" and the ZIP (before P4 the body STL).
- `PlateForm`: below Apply, `plate.download3mf` and `plate.downloadStl` with `plate.downloadHint`, shown while the saved text has something and `plateFits`. They follow the saved text, not the draft, and need no model.

**Built for the nameplate (N6, preview):**
- `ModelPreview` takes `plate` (`PreviewPlate`: the plate and letter STL URLs, their colors, `rimTopMm`). It loads in its own effect, so a text change does not reload the terrain parts; the plate group sits at `rimTopMm − pocketFloorMm` (the terrain bottom is z = 0). A failed load shows an `ErrorNotice` under the canvas, the rest of the preview stays.
- `GenerateSection` passes it when the model has its base, the saved text has something and `plateFits`, and the model's shape and size equal the project's (the plate files follow the project's frame). URLs: `GetPlateFileUrl(projectId, 'plate-board.stl' | 'plate-text.stl', project.updatedAt)`; the `?v=` query changes after a save, so the new text loads.

**Built for landmark models on a point:**
- `LandmarkModelForm` has a radio "place the model on" a building or a point (`landmarkModels.pick.*`). In point mode `BuildingPickerMap` (`pickMode`) takes a click anywhere as the point and draws it as a dot; the buildings stay as a guide. After a place search with coordinates, `landmarkModels.usePlacePoint` sets the point from Wikidata. Save sends an empty `osmId` (null); a record with `osmId` null opens in point mode.
- `LandmarkModelManager` shows the point (lat, lon) instead of the building id. `osmId` is `string | null` in `LandmarkModelRecord`, `LandmarkModelFields` and `LandmarkModelRef`.

**Built for nozzle profiles:**
- `ProjectView.print.nozzleMm` and `ProjectChanges.print` (`nozzleSizesMm`: 0.4, 0.2); layer meta v5 has `nozzleMm`.
- `BuildingsForm` has a nozzle radio (`buildings.nozzle`, `buildings.nozzle.04`, `buildings.nozzle.02`, hint `buildings.nozzleHint`); Apply sends `{ buildings: { enabled, mode }, print: { nozzleMm } }`. The nozzle changes only the buildings and landmark models.
- `useBuildingLayer` reloads when the nozzle changes (the layer depends on it).

**Built for pipeline 20 (landmark shells, triangle limits):**
- `GenerateSection` shows `generate.manyTriangles` when `stats.manyTriangles` is true (over 1.5M triangles; the model is still made).
- `errorWording` maps `TOO_MANY_TRIANGLES` (over 2M, 422) to `error.tooManyTriangles`.
- `landmarkModelRejectReasons` has `floatingParts` (`landmarkModels.reject.floatingParts`).

**Built in D7.2 (landmark models print):**
- Layer meta v4 (`modelCount`), feature kind `model` (with `model` print facts) and height source `model`; `ProjectView.landmarkModels`; `ModelStats.landmarkModelCount`.
- `RouteMap` draws model footprints like the other buildings. `useBuildingLayer` reloads when `project.landmarkModels` changes.
- `BuildingsStatus` shows `buildings.modelCount` when the layer has models; `GenerateSection` shows `generate.landmarkModelCount` when the model printed some.

**Built in D7.1 (landmark models library):**
- `AppHeader` has a menu: projects (`/`) and landmark models (`/landmark-models`).
- `src/components/landmark-models/LandmarkModelManager.tsx`: the list (name, QID, building, rotation, file and triangles), edit, delete (with a confirm), and the form for a new or edited model (mounted with a key per record).
- `LandmarkModelForm.tsx`: name, STL file (checked here for `.stl`, not empty, at most 30 MB; the backend checks the rest), the 3D preview, the place search, the building picker map, the rotation (range + number, whole degrees 0–359) and the QID. A picked place sets the QID (and the name when empty), flies the map there and loads its buildings. A clicked building sets the osmId and the point (its area centroid, `RingCenter`), and fills an empty QID and name from the building or the place it stands in. Editing loads the buildings around the stored point. A rejected STL shows `landmarkModels.reject.<reason>` from the error `details`.
- `PlaceSearch.tsx`: `GET /api/landmark-models/places` in the UI language; results without coordinates say so.
- `BuildingPickerMap.tsx`: OpenFreeMap map; "Load buildings here" asks for the buildings around the map center (`GET /api/landmark-models/buildings`, the first time can take 30–45 s); the buildings are clickable, the picked one is orange, and the model outline (blue, with a line toward the model's +Y side) is drawn over it.
- `StlPreview.tsx`: the STL scaled to 10 units, standing on its lowest point, turned by the rotation (clockwise seen from above, north away from the camera).
- `src/lib/useStlModel.ts`: loads an STL from a picked file or the gateway URL (state set only in promise callbacks, keyed by a source id) and builds its outline.
- `src/lib/modelOutline.ts`: `BuildModelOutline` (convex hull of the vertices seen from above, centered on the XY box), `PlaceModelOutline` (scaled to the picked building's longest side, 30 m when unknown, turned and centered), `RingCenter`, `RingLongestSideMeters`. The map outline only helps match the rotation; the printed size is fixed in mm.
- `ApiError` keeps the error body's `details`.

**Built in D6 (city blocks):**
- Layer meta v3 (`blockCount`, `towerCount`; `routeWidthMm` in both modes), feature kinds `landmark`, `block`, `tower`.
- `BuildingsStatus` in city blocks mode shows `buildings.blockCount`, and `buildings.towerCount` when there are towers (instead of `buildings.count`).
- `useBuildingLayer` reloads when the route width changes in both modes (blocks avoid the route too).
- `BuildingsForm` maps each mode to its wording key (`modeWordingKeys`): `buildings.mode.landmarks`, `buildings.mode.blocks` (a new key, because the D5 text of `buildings.mode.cityBlocks` said "every printable building").
- `RouteMap` draws buildings opaque (fill opacity 1), so a tower over its block does not show darker.

**Built in D5 (building modes):**
- `BuildingsForm` has a mode radio; Apply sends `{ buildings: { enabled, mode } }`.
- `useBuildingLayer` reloads when the mode changes, and in landmarks mode also when the roads toggle changes (the landmarks avoid them).
- `BuildingsStatus` shows the landmark count in landmarks mode, and `buildings.fameTagsOnly` when the layer's `fame` is `tagsOnly`.
- `printColors.ts` reads only `buildings.enabled` (like the backend copy).

**Built for the R2 move (step 5c):**
- `ModelFile.fileId`; `ModelFile.path` is now an R2 key (the UI still downloads through `GetModelFileUrl`). `ModelRecord.status` may be `expired` (the files were removed).
- `GenerateSection`: an `expired` model shows `generate.expired` and hides the downloads and the preview (the stats stay).
- `errorWording` maps `MODEL_EXPIRED` (410) to `error.modelExpired`.

**Built for the generation checklist:**
- `src/components/editor/GenerationChecklist.tsx`: one row per step the backend sends (`generate.step.<name>`), with an icon per status (empty circle, spinner, check, cross) and `generate.stepStatus.<status>` as its `aria-label`.
- `GenerateSection.HandleGenerate` polls `GetGenerationProgress` (`GET /api/projects/:id/models/progress`) every 1 s while `GenerateModel` is pending. Answers after the request settled and poll errors are ignored. The interval is cleared when the request settles and on unmount (ref + effect cleanup). On failure the checklist is hidden and the error notice shows.

**Built in D3 (rivers and canals):**
- `GenerateSection` shows `generate.waterwayCount` and `generate.waterAreaCount` when `stats.waterwayCount` / `stats.waterAreaCount` are set (OSM lines and OSM water areas such as the moat).
- `errorWording` maps `WATERWAYS_UNAVAILABLE` to `error.waterwaysUnavailable`.
- Rivers and canals are not drawn on the map. Bridges and rivers need no new setting.

**Built in D2 (minor roads):**
- `RoadsForm` shows `roads.hint` (replaces `roads.colorHint`, whose text still said "flush"): roads sit 0.1 mm below the surface, and minor streets print only up to 5 / 7.5 / 10 km at 100 / 150 / 200 mm.
- `GenerateSection` shows `generate.minorRoadsTooDense` when `stats.minorRoads` is `tooDense`.

**Built in P6 (base):**
- `ModelPreview` takes an optional `base: { url, pocketFloorMm }`. It loads `base.stl` with the parts and draws it at z = −`pocketFloorMm`, so the terrain bottom rests on the pocket floor. Without a base (models from before P6) it draws the preview-only plinth.
- `GenerateSection` passes the base when `model.base` exists and `base.stl` is listed, and shows the base size (`generate.base`). The download buttons are unchanged; the base is inside the 3MF and the ZIP.

**Code style:** the user's editor formats files with double quotes. Use double quotes in new or fully rewritten files.

## Wording (th/en)

- Never hard-code UI text. Use `const { T } = useWording()` and `T('key')`.
- `WordingProvider` (in the root layout) loads `GET /api/wordings` once. Children always render but stay hidden until wordings load. Next validates every segment, so never stop rendering `children`.
- The language (`th` default, or `en`) lives in `src/lib/languageStore.ts` (`localStorage` key `mytrophy.language`) and is read with `useSyncExternalStore`.
- Add new keys to `MyTrophyService/seed/wordings.json`, then restart project-service.
- Map API error codes to wording keys in `src/lib/errorWording.ts`.

## Rules

- Show map and data attribution: OpenStreetMap/OpenFreeMap, AWS Terrain Tiles sources, ESA WorldCover (CC-BY 4.0) with every model, and OpenStreetMap buildings and roads (ODbL) wherever they are shown or printed.
- Map and three.js components are client-only (`"use client"`; use dynamic import where SSR breaks them).
- Core function first. Keep styling minimal until the flow works end to end.

## Toolchain notes

- Next.js 16 (Turbopack), React 19, Tailwind 4. `AGENTS.md` is written by `next dev`. Read it, and read the guides in `node_modules/next/dist/docs/` before using Next APIs that may have changed.
- `next.config.ts` enables `cacheComponents` and `partialPrefetching` (scaffold defaults).
- `react-map-gl` v8: import from `react-map-gl/maplibre`.
- maplibre-gl 6 cannot find its worker after bundling. `scripts/copy-maplibre-worker.mjs` (run by `predev`/`prebuild`) copies it to `public/` (gitignored), and `RouteMap` calls `setWorkerUrl('/maplibre-gl-worker.mjs')`.
- Data is fetched client-side in `useEffect`. Set state only in promise callbacks or event handlers, because the lint rule `react-hooks/set-state-in-effect` is an error.
- Dynamic route params are runtime data under `cacheComponents`. Read them inside `<Suspense>` with `params.then(...)` (see `src/app/projects/[id]/page.tsx`).
- `next/dynamic` with `ssr: false` works only inside client components.
- Hidden routes stay mounted (Activity), so reset form state before `router.push`.

## Commands

Run from `MyTrophy/`. Copy `.env.example` to `.env.local` first.

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server on http://localhost:3000 |
| `npm run build` | Production build (also type-checks) |
| `npm run lint` | ESLint |

**Pre-commit check:** `npm run lint && npm run build`
