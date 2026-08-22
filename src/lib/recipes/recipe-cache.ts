import type { Recipe } from './types';

/**
 * In-memory recipe cache, module-level. Populated whenever a recipe passes
 * through the app — a successful AI import, or a catalog fetch — so the
 * detail screen can resolve it instantly without a redundant network call.
 * NOT persisted — cleared on reload/app restart; `resolveRecipeById` falls
 * back to GET /recipes/:id in that case, so this is a performance cache,
 * not the source of truth.
 */
const cache = new Map<string, Recipe>();

export function cacheRecipe(recipe: Recipe): void {
  cache.set(recipe.id, recipe);
}

export function cacheRecipes(recipes: Recipe[]): void {
  for (const recipe of recipes) cache.set(recipe.id, recipe);
}

export function getCachedRecipe(id: string): Recipe | undefined {
  return cache.get(id);
}
