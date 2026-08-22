import { fetchJSON } from './client';
import { normalizeUser } from './adapters';
import type { User } from '../recipes/types';

interface GoogleAuthResponse {
  ok: true;
  token: string;
  user: Record<string, unknown>;
}

/** POST /auth/google — establishes the session, no auth header sent. */
export async function authenticateWithGoogle(idToken: string): Promise<{ token: string; user: User }> {
  const data = await fetchJSON<GoogleAuthResponse>('/auth/google', {
    method: 'POST',
    body: JSON.stringify({ idToken }),
  });
  return { token: data.token, user: normalizeUser(data.user) };
}

interface MeResponse {
  ok: true;
  user: Record<string, unknown>;
}

/** GET /auth/me — used on boot to revalidate/refresh the cached user. */
export async function fetchCurrentUser(token: string): Promise<User> {
  const data = await fetchJSON<MeResponse>('/auth/me', { token });
  return normalizeUser(data.user);
}
