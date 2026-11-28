import {
  gpxUpload,
  type ApiErrorBody,
  type BuildingLayer,
  type Filament,
  type GenerationProgress,
  type ModelFileFormat,
  type ModelFileRole,
  type ModelRecord,
  type ProjectChanges,
  type ProjectView,
  type RouteFeature,
  type WordingMap,
} from "@/types/api";

const apiBaseUrl =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

/**
 * Error from an API call. `code` is the gateway error code, or
 * `NETWORK`, `FILE_TOO_LARGE`, `HTTP_<status>` when the gateway gave none.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Call a URL. Network failures and non-2xx responses throw ApiError.
 */
async function Request(url: string, init?: RequestInit): Promise<Response> {
  let response: Response;

  try {
    response = await fetch(url, { cache: "no-store", ...init });
  } catch {
    throw new ApiError(0, "NETWORK", "Cannot reach the server");
  }

  if (!response.ok) {
    const body = (await response
      .json()
      .catch(() => null)) as Partial<ApiErrorBody> | null;
    const fallbackCode =
      response.status === 413 ? "FILE_TOO_LARGE" : `HTTP_${response.status}`;
    const message = Array.isArray(body?.message)
      ? body.message.join(", ")
      : (body?.message ?? response.statusText);

    throw new ApiError(response.status, body?.code ?? fallbackCode, message);
  }

  return response;
}

/**
 * Call the gateway and parse JSON.
 */
async function RequestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await Request(`${apiBaseUrl}${path}`, init);

  return (await response.json()) as T;
}

/**
 * All UI wordings.
 */
export function GetWordings(): Promise<WordingMap> {
  return RequestJson<WordingMap>("/wordings");
}

/**
 * The filament catalog, including filaments that are no longer sold.
 */
export function GetFilaments(): Promise<Filament[]> {
  return RequestJson<Filament[]>("/filaments");
}

/**
 * All projects, newest first.
 */
export function ListProjects(): Promise<ProjectView[]> {
  return RequestJson<ProjectView[]>("/projects");
}

/**
 * One project.
 */
export function GetProject(id: string): Promise<ProjectView> {
  return RequestJson<ProjectView>(`/projects/${encodeURIComponent(id)}`);
}

/**
 * Route of a project as GeoJSON.
 */
export function GetProjectRoute(id: string): Promise<RouteFeature> {
  return RequestJson<RouteFeature>(`/projects/${encodeURIComponent(id)}/route`);
}

/**
 * Printable OSM buildings of a project area as GeoJSON (can take a while the
 * first time, while the backend asks OpenStreetMap).
 */
export function GetProjectBuildings(id: string): Promise<BuildingLayer> {
  return RequestJson<BuildingLayer>(
    `/projects/${encodeURIComponent(id)}/buildings`,
  );
}

/**
 * Upload a GPX file and create a project.
 */
export function CreateProject(file: File, name?: string): Promise<ProjectView> {
  const form = new FormData();
  const trimmedName = name?.trim();

  form.append(gpxUpload.fieldName, file);

  if (trimmedName) {
    form.append("name", trimmedName);
  }

  return RequestJson<ProjectView>("/projects", { method: "POST", body: form });
}

/**
 * Change frame, padding, exaggeration, route width or the buildings toggle.
 * Returns the updated project.
 */
export function UpdateProject(
  id: string,
  changes: ProjectChanges,
): Promise<ProjectView> {
  return RequestJson<ProjectView>(`/projects/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
}

/**
 * Generate a 3D model for a project (synchronous, up to about a minute).
 */
export function GenerateModel(projectId: string): Promise<ModelRecord> {
  return RequestJson<ModelRecord>(
    `/projects/${encodeURIComponent(projectId)}/models`,
    {
      method: "POST",
    },
  );
}

/**
 * Checklist of the generation running for a project (polled while
 * `GenerateModel` is pending).
 */
export function GetGenerationProgress(
  projectId: string,
): Promise<GenerationProgress> {
  return RequestJson<GenerationProgress>(
    `/projects/${encodeURIComponent(projectId)}/models/progress`,
  );
}

/**
 * Models of a project, newest first.
 */
export function ListModels(projectId: string): Promise<ModelRecord[]> {
  return RequestJson<ModelRecord[]>(
    `/projects/${encodeURIComponent(projectId)}/models`,
  );
}

/**
 * Download URL of a model file.
 */
export function GetModelFileUrl(
  modelId: string,
  role: ModelFileRole,
  format: ModelFileFormat,
): string {
  return `${apiBaseUrl}/models/${encodeURIComponent(modelId)}/files/${role}.${format}`;
}

/**
 * Fetch a model file as bytes (for the 3D preview).
 */
export async function FetchModelFile(url: string): Promise<ArrayBuffer> {
  const response = await Request(url);

  return response.arrayBuffer();
}
