import { Platform } from 'react-native';

/**
 * The ONLY place the backend base URL is resolved. Consolidates what used
 * to be three divergent env-var/host schemes into one: an explicit
 * EXPO_PUBLIC_API_URL always wins, otherwise fall back to a platform-aware
 * local default (Android emulators can't reach the host machine via
 * `localhost`, they need `10.0.2.2`).
 */
export function resolveApiBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv && fromEnv.trim().length > 0) {
    return fromEnv.trim().replace(/\/+$/, '');
  }
  const host = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
  return `http://${host}:8787`;
}

export class ApiError extends Error {
  /** HTTP status, when the server actually responded (absent on a network-level failure). */
  status?: number;
  /** Código estable del backend ('rate_limited', 'ai_timeout'…) cuando lo manda. */
  code?: string;
  /**
   * Segundos que hay que esperar antes de reintentar. Solo viene en un 429:
   * permite decir "esperá 12s" en vez de un "error" pelado.
   */
  retryAfter?: number;

  constructor(message: string, status?: number, options: { code?: string; retryAfter?: number } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = options.code;
    this.retryAfter = options.retryAfter;
  }

  /** True cuando el backend pidió frenar (tope de uso alcanzado). */
  get isRateLimited(): boolean {
    return this.status === 429 || this.code === 'rate_limited';
  }
}

interface FetchJSONOptions extends Omit<RequestInit, 'headers'> {
  token?: string | null;
  headers?: Record<string, string>;
}

/** Thin fetch wrapper: JSON body, bearer auth, and the app's error contract in one place. */
export async function fetchJSON<T>(path: string, options: FetchJSONOptions = {}): Promise<T> {
  const { token, headers, ...rest } = options;
  const url = `${resolveApiBaseUrl()}${path}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    });
  } catch {
    throw new ApiError('No pudimos conectarnos con el servidor. Revisá tu conexión e intentá de nuevo.');
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // some error responses may not carry a JSON body — data stays null
  }

  const body = data as { ok?: boolean; error?: string; code?: string; retryAfter?: number } | null;
  if (!response.ok || body?.ok === false) {
    // `Retry-After` es el header estándar; el body lo repite para los clientes
    // que no pueden leer headers. Gana el que exista.
    const headerRetry = Number(response.headers.get('Retry-After'));
    throw new ApiError(body?.error ?? 'Ocurrió un error inesperado. Intentá de nuevo.', response.status, {
      code: body?.code,
      retryAfter: body?.retryAfter ?? (Number.isFinite(headerRetry) && headerRetry > 0 ? headerRetry : undefined),
    });
  }

  return data as T;
}
