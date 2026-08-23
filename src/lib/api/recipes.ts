import { ApiError, fetchJSON } from './client';
import { adaptRecipeRow, type RawRecipeRow } from './adapters';
import { getStoredToken } from '../storage/secure-session';
import type { Recipe } from '../recipes/types';

interface CatalogResponse {
  ok: true;
  recipes: RawRecipeRow[];
}

/**
 * GET /recipes — the catalog, plus the signed-in user's own imports when a
 * token is available (the backend adds `OR user_id = <token's user>` only
 * when it sees a valid Authorization header). Anonymous, this is
 * catalog-only. `getStoredToken()` returning null is expected pre-login and
 * not an error — it just means we fetch without a token.
 */
export async function fetchCatalogRecipes(): Promise<Recipe[]> {
  const token = await getStoredToken();
  const data = await fetchJSON<CatalogResponse>('/recipes', { token });
  return data.recipes.map(adaptRecipeRow);
}

interface RecipeByIdResponse {
  ok: true;
  recipe: RawRecipeRow;
}

/** GET /recipes/:id — network fallback for when a recipe isn't in the local cache (reload, deep link). Returns null on a 404. */
export async function fetchRecipeById(id: string): Promise<Recipe | null> {
  try {
    const data = await fetchJSON<RecipeByIdResponse>(`/recipes/${id}`);
    return adaptRecipeRow(data.recipe);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

interface ImportResponse {
  ok: true;
  recipe: RawRecipeRow;
}

/**
 * POST /recipes/import — the app's single AI-import entry point. Throws
 * before attempting any network call when there's no stored token, so the
 * failure is a clear message instead of an obscure 401. The backend saves
 * the recipe to the catalog automatically — there's no separate save step.
 */
export async function importRecipeFromUrl(url: string): Promise<Recipe> {
  const token = await getStoredToken();
  if (!token) {
    throw new Error('Debés iniciar sesión para guardar recetas');
  }
  const data = await fetchJSON<ImportResponse>('/recipes/import', {
    method: 'POST',
    token,
    body: JSON.stringify({ url }),
  });
  return adaptRecipeRow(data.recipe);
}
