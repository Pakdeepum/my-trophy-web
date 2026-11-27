import {
  gpxUpload,
  type ApiErrorBody,
  type ProjectView,
  type RouteFeature,
  type WordingMap,
} from '@/types/api';

const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

/**
 * Error from an API call. `code` is the gateway error code, or
 * `NETWORK`, `FILE_TOO_LARGE`, `HTTP_<status>` when the gateway gave none.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Call the gateway and parse JSON. Non-2xx responses throw ApiError.
 */
async function RequestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${apiBaseUrl}${path}`, { cache: 'no-store', ...init });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Cannot reach the server');
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as Partial<ApiErrorBody> | null;
    const fallbackCode = response.status === 413 ? 'FILE_TOO_LARGE' : `HTTP_${response.status}`;
    const message = Array.isArray(body?.message)
      ? body.message.join(', ')
      : (body?.message ?? response.statusText);

    throw new ApiError(response.status, body?.code ?? fallbackCode, message);
  }

  return (await response.json()) as T;
}

/**
 * All UI wordings.
 */
export function GetWordings(): Promise<WordingMap> {
  return RequestJson<WordingMap>('/wordings');
}

/**
 * All projects, newest first.
 */
export function ListProjects(): Promise<ProjectView[]> {
  return RequestJson<ProjectView[]>('/projects');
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
 * Upload a GPX file and create a project.
 */
export function CreateProject(file: File, name?: string): Promise<ProjectView> {
  const form = new FormData();
  const trimmedName = name?.trim();

  form.append(gpxUpload.fieldName, file);

  if (trimmedName) {
    form.append('name', trimmedName);
  }

  return RequestJson<ProjectView>('/projects', { method: 'POST', body: form });
}
