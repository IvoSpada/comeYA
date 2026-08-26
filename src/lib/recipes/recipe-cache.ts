import type { Recipe, RecipeSummary } from './types';

/**
 * In-memory recipe cache, module-level. NOT persisted — cleared on reload/app
 * restart; `resolveRecipeById` falls back to GET /recipes/:id in that case, so
 * this is a performance cache, not the source of truth.
 *
 * Two levels, because the two endpoints return two different shapes:
 *
 * - `summaries` — what list pages return. Feeds the detail screen's hero and
 *   badges the instant it opens, before the body arrives.
 * - `full` — recipes with `steps`/`ingredients`, from GET /recipes/:id,
 *   /recipes/recommend, /favorites or a finished import.
 *
 * Both are bounded. Paging the whole catalog used to retain all 12.675 full
 * recipes (~27 MB of heap, never released, not even on logout) — an OOM on a
 * low-end Android, not a slowdown. These caps keep it under ~0.5 MB.
 */
const MAX_SUMMARIES = 600;
const MAX_FULL = 80;

/**
 * LRU over a plain Map: Map preserves insertion order, so deleting and
 * re-setting on access moves an entry to the end, and eviction takes the first
 * key. No dependency needed.
 */
function touch<T>(cache: Map<string, T>, id: string, value: T, max: number): void {
  cache.delete(id);
  cache.set(id, value);
  while (cache.size > max) {
    const oldest = cache.keys().next();
    if (oldest.done) break;
    cache.delete(oldest.value);
  }
}

function read<T>(cache: Map<string, T>, id: string): T | undefined {
  const value = cache.get(id);
  // Re-insert so a recipe the user keeps opening doesn't get evicted.
  if (value !== undefined) touch(cache, id, value, Number.POSITIVE_INFINITY);
  return value;
}

const summaries = new Map<string, RecipeSummary>();
const full = new Map<string, Recipe>();

/** Caches the full recipe, and its card fields alongside. */
export function cacheRecipe(recipe: Recipe): void {
  touch(full, recipe.id, recipe, MAX_FULL);
  touch(summaries, recipe.id, recipe, MAX_SUMMARIES);
}

/** Caches a page of list rows. Does NOT touch the full cache — these have no body. */
export function cacheRecipeSummaries(rows: RecipeSummary[]): void {
  for (const row of rows) touch(summaries, row.id, row, MAX_SUMMARIES);
}

export function cacheRecipes(recipes: Recipe[]): void {
  for (const recipe of recipes) cacheRecipe(recipe);
}

/**
 * Only returns recipes that actually have a body. A summary is never passed
 * off as a full recipe — the detail screen would render empty ingredients and
 * steps and look broken rather than loading.
 */
export function getCachedRecipe(id: string): Recipe | undefined {
  return read(full, id);
}

/** The card fields, if this recipe passed through any list or detail. */
export function getCachedSummary(id: string): RecipeSummary | undefined {
  return read(summaries, id) ?? read(full, id);
}

/**
 * Evicts a single recipe. Called after deleting one of the user's own imports:
 * without this, `resolveRecipeById` would keep serving it from cache and the
 * recipe would appear to come back on the next navigation.
 */
export function forgetRecipe(id: string): void {
  summaries.delete(id);
  full.delete(id);
}

/**
 * Clears everything — call on logout, so the next account on this device
 * doesn't inherit the previous user's recipes (their own imports included,
 * which `resolveRecipeById` would otherwise serve straight from cache without
 * ever asking the backend).
 */
export function resetRecipeCache(): void {
  summaries.clear();
  full.clear();
}
