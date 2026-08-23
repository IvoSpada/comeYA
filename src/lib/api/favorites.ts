import { fetchJSON } from './client';
import { adaptRecipeRow, type RawRecipeRow } from './adapters';
import { getStoredToken } from '../storage/secure-session';
import type { Recipe } from '../recipes/types';

interface FavoritesResponse {
  ok: true;
  recipes: RawRecipeRow[];
}

/** GET /favorites — the user's favourited recipes, newest first. */
export async function fetchFavorites(): Promise<Recipe[]> {
  const token = await getStoredToken();
  if (!token) return [];
  const data = await fetchJSON<FavoritesResponse>('/favorites', { token });
  return data.recipes.map(adaptRecipeRow);
}

/**
 * POST /favorites — explicit toggle rather than DELETE, so the request stays
 * idempotent and the allowed CORS methods stay GET/POST/OPTIONS.
 */
export async function setFavorite(recipeId: string, favorite: boolean): Promise<void> {
  const token = await getStoredToken();
  if (!token) {
    throw new Error('Debés iniciar sesión para usar favoritos.');
  }
  await fetchJSON('/favorites', {
    method: 'POST',
    token,
    body: JSON.stringify({ recipeId, favorite }),
  });
}
