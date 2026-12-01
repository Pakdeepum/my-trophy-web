import { ApiError } from '@/lib/apiClient';

const wordingKeyByCode: Record<string, string> = {
  NETWORK: 'error.network',
  FILE_TOO_LARGE: 'error.fileTooLarge',
  INVALID_FILE: 'error.invalidFile',
  INVALID_GPX: 'error.invalidGpx',
  NOT_FOUND: 'error.projectNotFound',
  SERVICE_UNAVAILABLE: 'error.serviceUnavailable',
  TIMEOUT: 'error.timeout',
  TERRAIN_UNAVAILABLE: 'error.terrainUnavailable',
  BUILDINGS_UNAVAILABLE: 'error.buildingsUnavailable',
  ROADS_UNAVAILABLE: 'error.roadsUnavailable',
  WATERWAYS_UNAVAILABLE: 'error.waterwaysUnavailable',
  TOO_MANY_COLORS: 'error.tooManyColors',
  INVALID_PLATE_TEXT: 'error.invalidPlateText',
  TOO_MANY_TRIANGLES: 'error.tooManyTriangles',
  LANDCOVER_UNAVAILABLE: 'error.landCoverUnavailable',
  MODEL_FAILED: 'error.modelFailed',
  MODEL_EXPIRED: 'error.modelExpired',
  INVALID_PAYLOAD: 'error.invalidInput',
};

/**
 * Wording key for an error shown to the user. Unknown errors use `error.generic`.
 */
export function GetErrorWordingKey(error: unknown): string {
  if (error instanceof ApiError) {
    return wordingKeyByCode[error.code] ?? 'error.generic';
  }

  return 'error.generic';
}
