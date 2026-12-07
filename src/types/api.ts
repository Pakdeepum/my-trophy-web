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
 * Nozzle sizes (mm) a project can print with. The nozzle sets the narrowest
 * buildings and landmark model parts (0.9 mm with 0.4, 0.5 mm with 0.2) and
 * the landmark model size.
 */
export const nozzleSizesMm = [0.4, 0.2] as const;

export type NozzleMm = (typeof nozzleSizesMm)[number];

/**
 * Filament materials. A print uses one material.
 */
export const filamentMaterials = ['pla', 'petg'] as const;

export type FilamentMaterial = (typeof filamentMaterials)[number];

/**
 * Color slots of a project: the six terrain types, the route, the buildings,
 * the roads, the base, and the nameplate and its letters (the base and the
 * nameplate are printed separately, never counted).
 */
export const colorSlots = [
  ...terrainTypes,
  'route',
  'buildings',
  'roads',
  'base',
  'plate',
  'plateText',
] as const;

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
  maxPlateLines: 2,
  maxPlateLineChars: 200,
} as const;

/**
 * Every character the nameplate can print (same as the backend
 * `plateCharacters`): English letters, digits, the space and a few symbols.
 */
export const plateCharacters =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:-/&'!()#";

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
  print?: { nozzleMm?: NozzleMm };
  colors?: {
    material?: FilamentMaterial;
    filaments?: Partial<SlotFilaments>;
    maxColors?: ColorLimit;
  };
  plate?: { lines?: string[] };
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
  print: { nozzleMm: NozzleMm };
  colors: {
    material: FilamentMaterial;
    filaments: SlotFilaments;
    maxColors: ColorLimit;
  };
  // Nameplate text, one entry per line (line 1 next to the terrain); none means no plate
  plate: { lines: string[] };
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
  // Landmark models whose point lies in the outline's bbox (print fields only)
  landmarkModels: LandmarkModelRef[];
  // Most characters per nameplate line for this shape and size (one entry per line),
  // and whether the saved text still fits them
  plateLimits: number[];
  plateFits: boolean;
}

/**
 * What a project and its building layer know of a landmark model.
 */
export interface LandmarkModelRef {
  id: string;
  // Null for a model placed on a point (no building)
  osmId: string | null;
  wikidata: string | null;
  point: LonLat;
  rotationDeg: number;
  storedPath: string;
  createdAt: string;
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
 * Where a building height came from (`model`: an uploaded landmark model).
 */
export type BuildingHeightSource = 'height' | 'levels' | 'default' | 'model';

/**
 * How buildings print: `landmarks` (at most 50 prominent buildings, enlarged
 * and placed clear of the route, roads and water) or `cityBlocks` (nearby
 * buildings merged into blocks split by the streets, with towers on them).
 */
export const buildingModes = ["landmarks", "cityBlocks"] as const;

export type BuildingMode = (typeof buildingModes)[number];

/**
 * One printable building footprint (outer ring counter-clockwise, holes
 * clockwise): a landmark, a city block, a tower standing on a block, or the
 * footprint of an uploaded landmark model (`model` tells how it prints).
 * Landmarks carry their name and Wikidata id when known.
 */
export interface BuildingFeature {
  type: 'Feature';
  geometry: { type: 'Polygon'; coordinates: LonLat[][] };
  properties: {
    osmId: string;
    heightM: number;
    heightSource: BuildingHeightSource;
    kind: "landmark" | "block" | "tower" | "model";
    name?: string;
    wikidata?: string;
    model?: {
      id: string;
      storedPath: string;
      scale: number;
      rotationDeg: number;
      center: LonLat;
      heightMm: number;
    };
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
    version: 5;
    layerId: string;
    mode: BuildingMode;
    // The nozzle the layer was built for
    nozzleMm: NozzleMm;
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
    // Landmark models placed (both modes)
    modelCount: number;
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
/**
 * Model file roles: the parts, the base (`base.stl`, `base.3mf` from
 * nameplate N5 on), the model 3MF, the STL ZIP, the piece STL (every part in
 * one STL, N5) and the scene GLB (built at download, N5).
 */
export type ModelFileRole =
  | ModelPartRole
  | 'base'
  | 'model'
  | 'parts'
  | 'piece'
  | 'scene';

export type ModelFileFormat = 'stl' | '3mf' | 'zip' | 'glb';

/**
 * Nameplate files of a project (`GET /projects/:id/plate/:fileName`).
 */
export type PlateFileName =
  | 'plate.3mf'
  | 'plate.stl'
  | 'plate-board.stl'
  | 'plate-text.stl';

/**
 * One printable part of a model (one filament). Its STL is `<role>.stl`.
 * `members` (from P5.3 on) lists every role printed in this part; `role` is
 * the first of them. `name` (from nameplate N5 on) is its 3MF part name.
 */
export interface ModelPart {
  role: ModelPartRole;
  members?: ModelPartRole[];
  name?: string;
  color: string;
  triangleCount: number;
  volumeMm3: number;
}

/**
 * One generated model file: `path` is its R2 key, `fileId` its registered
 * file (the UI downloads through the gateway URL, not these).
 */
export interface ModelFile {
  role: ModelFileRole;
  format: ModelFileFormat;
  path: string;
  fileId: string;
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
  // From D7 on, set only when buildings were on: landmark models printed
  landmarkModelCount?: number;
  // From pipeline 20 on: more than 1.5M triangles (the model shows a notice)
  manyTriangles?: boolean;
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
  // `expired`: the files were removed; downloads answer 410 MODEL_EXPIRED
  status: 'ready' | 'failed' | 'expired';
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

/**
 * Landmark model upload rules (same as the backend). The model is scaled to
 * a fixed size on the print, so its units do not matter. Z is up.
 */
export const landmarkModelUpload = {
  fieldName: 'stl',
  extension: '.stl',
  maxBytes: 30 * 1024 * 1024,
  maxTriangles: 500_000,
  maxNameLength: 120,
} as const;

/**
 * Why an uploaded STL was rejected (`details.reason` of `INVALID_FILE`).
 */
export const landmarkModelRejectReasons = [
  'notStl',
  'empty',
  'notManifold',
  'tooManyTriangles',
  'floatingParts',
] as const;

export type LandmarkModelRejectReason = (typeof landmarkModelRejectReasons)[number];

/**
 * Stored STL of a landmark model. `sizeUnits` is its bounding box size
 * (x, y, z) in the file's own units.
 */
export interface LandmarkModelFile {
  storedPath: string;
  originalName: string;
  bytes: number;
  triangleCount: number;
  sizeUnits: [number, number, number];
}

/**
 * A user-uploaded 3D model that prints in place of one OSM building, or on
 * a point picked on the map (`osmId` null; a building under the point is
 * replaced). `point` is the center of that building when it was picked, or
 * the picked point; `rotationDeg` is whole degrees clockwise seen from above
 * (at 0 the model's +Y axis faces north). `wikidata` is the QID of the
 * place, optional.
 */
export interface LandmarkModelRecord {
  id: string;
  name: string;
  wikidata: string | null;
  osmId: string | null;
  point: LonLat;
  rotationDeg: number;
  file: LandmarkModelFile;
  createdAt: string;
  updatedAt: string;
}

/**
 * Fields sent when a landmark model is created or changed.
 */
export interface LandmarkModelFields {
  name: string;
  wikidata: string | null;
  osmId: string | null;
  point: LonLat;
  rotationDeg: number;
}

/**
 * Languages the place search asks Wikidata in.
 */
export type PlaceSearchLanguage = Language;

/**
 * Place search limits (same as the backend).
 */
export const placeSearchLimits = {
  minQueryLength: 2,
  maxQueryLength: 100,
  maxResults: 10,
} as const;

/**
 * One Wikidata item found by the place search. `point` is null when the item
 * has no coordinates.
 */
export interface PlaceSearchResult {
  wikidata: string;
  label: string;
  description: string | null;
  point: LonLat | null;
}

/**
 * One OSM building near a point, for picking the building a model replaces.
 */
export interface NearbyBuildingFeature {
  type: 'Feature';
  geometry: { type: 'Polygon'; coordinates: LonLat[][] };
  properties: {
    osmId: string;
    heightM: number;
    name?: string;
    wikidata?: string;
    placeName?: string;
    placeWikidata?: string;
  };
}

/**
 * The OSM buildings near a point. `bbox` is the box they come from.
 */
export interface NearbyBuildings {
  type: 'FeatureCollection';
  bbox: Bbox;
  features: NearbyBuildingFeature[];
  attribution: string;
}
