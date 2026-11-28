// Copied from MyTrophyService/libs/contracts. Keep in sync by hand for now.

export type LonLat = [number, number];

export type Bbox = [number, number, number, number];

export const frameShapes = ['pentagon', 'square', 'hexagon', 'circle', 'ellipse'] as const;

export type FrameShape = (typeof frameShapes)[number];

export const frameSizesMm = [100, 150, 200] as const;

export type FrameSizeMm = (typeof frameSizesMm)[number];

export type ExaggerationMode = 'auto' | 'manual';

/**
 * Land-cover types, each with its own color. `terrain` is the default.
 */
export const terrainTypes = ['terrain', 'water', 'forest', 'green', 'urban', 'snow'] as const;

export type TerrainType = (typeof terrainTypes)[number];

/**
 * Selectable limits for the number of distinct print colors (filament slots).
 */
export const colorLimits = [4, 7] as const;

export type ColorLimit = (typeof colorLimits)[number];

/**
 * Filament materials. A print uses one material.
 */
export const filamentMaterials = ['pla', 'petg'] as const;

export type FilamentMaterial = (typeof filamentMaterials)[number];

/**
 * Color slots of a project: the six terrain types, the route, the buildings,
 * the roads and the base (printed separately, never counted).
 */
export const colorSlots = [...terrainTypes, 'route', 'buildings', 'roads', 'base'] as const;

export type ColorSlot = (typeof colorSlots)[number];

/**
 * One filament from the catalog (GET /api/filaments). `group` is the product
 * line, e.g. `PLA Basic`.
 */
export interface Filament {
  id: string;
  brand: string;
  group: string;
  material: FilamentMaterial;
  name: string;
  code?: string;
  hex: string;
  available?: boolean;
}

export type SlotFilaments = Record<ColorSlot, string>;

export type SlotPalette = Record<ColorSlot, Filament>;

/**
 * Allowed ranges for user settings (same as the backend).
 */
export const projectSettingLimits = {
  minPaddingPct: 0,
  maxPaddingPct: 100,
  minExaggeration: 0.5,
  maxExaggeration: 20,
  minRouteWidthMm: 0.4,
  maxRouteWidthMm: 2,
  routeWidthStepMm: 0.1,
} as const;

/**
 * Frame cut outline on the map (GeoJSON Polygon Feature).
 */
export interface FrameOutlineFeature {
  type: 'Feature';
  bbox: Bbox;
  geometry: { type: 'Polygon'; coordinates: LonLat[][] };
  properties: {
    shape: FrameShape;
    sizeMm: FrameSizeMm;
    widthMeters: number;
    heightMeters: number;
  };
}

/**
 * Settings sent with PATCH /api/projects/:id. All fields optional.
 */
export interface ProjectChanges {
  frame?: { shape?: FrameShape; sizeMm?: FrameSizeMm };
  area?: { paddingPct?: number };
  terrain?: { exaggerationMode?: ExaggerationMode; exaggeration?: number };
  route?: { widthMm?: number };
  buildings?: { enabled?: boolean; mode?: BuildingMode };
  roads?: { enabled?: boolean };
  colors?: {
    material?: FilamentMaterial;
    filaments?: Partial<SlotFilaments>;
    maxColors?: ColorLimit;
  };
}

export type GpxSource = 'track' | 'route';

export const languages = ['th', 'en'] as const;

export type Language = (typeof languages)[number];

export type WordingEntry = Record<Language, string>;

export type WordingMap = Record<string, WordingEntry>;

/**
 * Project as returned by the gateway.
 */
export interface ProjectView {
  id: string;
  name: string;
  gpxFileId: string;
  area: {
    centerLat: number;
    centerLon: number;
    sizeMeters: number;
    paddingPct: number;
  };
  frame: { shape: FrameShape; sizeMm: FrameSizeMm };
  terrain: {
    exaggerationMode: ExaggerationMode;
    exaggeration: number;
    targetReliefMm: number;
    minThicknessMm: number;
    cellMm: number;
  };
  route: { widthMm: number };
  buildings: { enabled: boolean; mode: BuildingMode };
  roads: { enabled: boolean };
  colors: {
    material: FilamentMaterial;
    filaments: SlotFilaments;
    maxColors: ColorLimit;
  };
  createdAt: string;
  updatedAt: string;
  // Catalog filament of each slot, and the hash a model of these settings gets
  palette: SlotPalette;
  configHash: string;
  routeSummary: {
    originalName: string;
    pointCount: number;
    distanceMeters: number;
    bbox: Bbox;
    source: GpxSource;
  };
  frameOutline: FrameOutlineFeature;
}

/**
 * Route of a project as a GeoJSON Feature.
 */
export interface RouteFeature {
  type: 'Feature';
  bbox: Bbox;
  geometry: { type: 'LineString'; coordinates: LonLat[] };
  properties: { projectId: string; distanceMeters: number; pointCount: number };
}

/**
 * Where a building height came from.
 */
export type BuildingHeightSource = 'height' | 'levels' | 'default';

/**
 * How buildings print: `landmarks` (at most 50 prominent buildings, enlarged
 * and placed clear of the route, roads and water) or `cityBlocks` (nearby
 * buildings merged into blocks split by the streets, with towers on them).
 */
export const buildingModes = ["landmarks", "cityBlocks"] as const;

export type BuildingMode = (typeof buildingModes)[number];

/**
 * One printable building footprint (outer ring counter-clockwise, holes
 * clockwise): a landmark, a city block, or a tower standing on a block.
 * Landmarks carry their name and Wikidata id when known.
 */
export interface BuildingFeature {
  type: 'Feature';
  geometry: { type: 'Polygon'; coordinates: LonLat[][] };
  properties: {
    osmId: string;
    heightM: number;
    heightSource: BuildingHeightSource;
    kind: "landmark" | "block" | "tower";
    name?: string;
    wikidata?: string;
  };
}

/**
 * Printable OSM buildings of a project area, from GET /api/projects/:id/buildings.
 * The model uses the same file, so the map shows what prints.
 */
export interface BuildingLayer {
  type: 'FeatureCollection';
  features: BuildingFeature[];
  meta: {
    version: 3;
    layerId: string;
    mode: BuildingMode;
    fetchedAt: string | null;
    area: {
      centerLat: number;
      centerLon: number;
      sizeMeters: number;
      shape: FrameShape;
      sizeMm: FrameSizeMm;
    };
    keptCount: number;
    droppedSmallCount: number;
    droppedLimitCount: number;
    skippedReason: 'areaTooLarge' | null;
    // The route width the buildings avoided (null when skipped)
    routeWidthMm: number | null;
    // Landmarks mode only (null for city blocks)
    withRoads: boolean | null;
    fame: "wikidata" | "tagsOnly" | null;
    landmarkCount: number | null;
    // City blocks mode only (null for landmarks)
    blockCount: number | null;
    towerCount: number | null;
    attribution: string;
  };
}

/**
 * Body of every HTTP error from the gateway.
 */
export interface ApiErrorBody {
  statusCode: number;
  code?: string;
  message: string | string[];
  details?: Record<string, unknown>;
}

/**
 * Roles of model parts: the body (the `terrain` type), the route, the
 * buildings, the roads, or one other terrain type.
 */
export type ModelPartRole =
  | 'body'
  | 'route'
  | 'buildings'
  | 'roads'
  | Exclude<TerrainType, 'terrain'>;

/**
 * Part roles plus the base tray (`base.stl`, from P6 on) and the bundles:
 * `model` (3MF) and `parts` (STL ZIP).
 */
export type ModelFileRole = ModelPartRole | 'base' | 'model' | 'parts';

export type ModelFileFormat = 'stl' | '3mf' | 'zip';

/**
 * One printable part of a model (one filament). Its STL is `<role>.stl`.
 * `members` (from P5.3 on) lists every role printed in this part; `role` is
 * the first of them.
 */
export interface ModelPart {
  role: ModelPartRole;
  members?: ModelPartRole[];
  color: string;
  triangleCount: number;
  volumeMm3: number;
}

/**
 * One generated model file.
 */
export interface ModelFile {
  role: ModelFileRole;
  format: ModelFileFormat;
  path: string;
  bytes: number;
}

/**
 * Facts about a generated model.
 */
export interface ModelStats {
  // Missing on models generated before P3 (square only)
  shape?: FrameShape;
  widthMm?: number;
  depthMm?: number;
  sizeMm: number;
  cellMm: number;
  exaggeration: number;
  reliefMm: number;
  heightMm: number;
  minElevationM: number;
  maxElevationM: number;
  elapsedMs: number;
  // Missing on models generated before P4 (body only)
  routeLengthMm?: number;
  routePointCount?: number;
  // Set only when buildings were on (0 means none printed)
  buildingCount?: number;
  // Set only when roads were on (0 means none printed)
  roadCount?: number;
  // Set only when roads were on, from D2 on: whether the minor streets printed
  minorRoads?: MinorRoadStatus;
  // From D3 on: OSM river, canal and stream pieces printed in the water (0 means none)
  waterwayCount?: number;
  // OSM water areas (moats, rivers, canals, lakes) printed in the water (0 means none)
  waterAreaCount?: number;
}

/**
 * Whether a model's roads include the minor streets: `included`, `tooCoarse`
 * (the area is too wide) or `tooDense` (they would print as solid road
 * color, so they were dropped).
 */
export type MinorRoadStatus = "included" | "tooCoarse" | "tooDense";

/**
 * The base tray of a model (from P6 on): printed separately, no color. The
 * terrain piece sits in its pocket, `pocketFloorMm` above the base bottom.
 */
export interface ModelBase {
  widthMm: number;
  depthMm: number;
  heightMm: number;
  pocketFloorMm: number;
  triangleCount: number;
  volumeMm3: number;
}

/**
 * Generated model as returned by the gateway.
 */
export interface ModelRecord {
  id: string;
  projectId: string;
  configHash: string;
  files: ModelFile[];
  // Missing on models generated before P4
  parts?: ModelPart[];
  // Missing on models generated before P6
  base?: ModelBase;
  triangleCount: number;
  stats: ModelStats;
  status: 'ready' | 'failed';
  error?: string;
  createdAt: string;
}

/**
 * Rows of the generation checklist, in display order: `map` (grid and
 * route), `buildings` (while on), `roadsAndWater` (roads on) or `water`
 * (roads off), and `file` (mesh and save).
 */
export type GenerationStep = "map" | "buildings" | "roadsAndWater" | "water" | "file";

export type GenerationStepStatus = "pending" | "running" | "done" | "failed";

/**
 * One row of the generation checklist.
 */
export interface GenerationStepState {
  name: GenerationStep;
  status: GenerationStepStatus;
}

/**
 * `GET /api/projects/:id/models/progress`: `running` is false and `steps`
 * empty when no generation runs; `steps` is also empty for the first
 * moments of a run.
 */
export interface GenerationProgress {
  running: boolean;
  steps: GenerationStepState[];
}

/**
 * GPX upload rules (same as the backend).
 */
export const gpxUpload = {
  fieldName: 'gpx',
  extension: '.gpx',
  maxBytes: 20 * 1024 * 1024,
  maxNameLength: 120,
} as const;
