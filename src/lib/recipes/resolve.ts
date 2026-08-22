import { MOCK_RECIPES } from './mock-catalog';
import { getCachedRecipe, cacheRecipe } from './recipe-cache';
import { fetchRecipeById } from '../api/recipes';
import type { Recipe } from './types';

/**
 * Resolves a recipe by id, in order:
 * 1. the in-memory cache (just-imported or just-fetched-from-catalog recipes)
 * 2. the local mock catalog (Chat's fixed demo recipe — Chat stays fully mocked)
 * 3. GET /recipes/:id — covers a reload or direct deep link once the cache is gone
 * undefined only when the id genuinely doesn't exist (a 404). A network/
 * server failure on step 3 throws instead — the caller should show a
 * retry-able error state, not a false "not found".
 */
export async function resolveRecipeById(id: string): Promise<Recipe | undefined> {
  const cached = getCachedRecipe(id);
  if (cached) return cached;

  const mock = MOCK_RECIPES.find((recipe) => recipe.id === id);
  if (mock) return mock;

  const fetched = await fetchRecipeById(id);
  if (fetched) {
    cacheRecipe(fetched);
    return fetched;
  }

  return undefined;
}
