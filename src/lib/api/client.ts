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

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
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

  const body = data as { ok?: boolean; error?: string } | null;
  if (!response.ok || body?.ok === false) {
    throw new ApiError(body?.error ?? 'Ocurrió un error inesperado. Intentá de nuevo.', response.status);
  }

  return data as T;
}
