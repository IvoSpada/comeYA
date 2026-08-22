import { filterCatalog, type CatalogFilters } from './filters';
import type { Recipe, RecipeComplexity } from './types';

const COMPLEXITY_ORDER: RecipeComplexity[] = ['simple', 'medio', 'complejo'];

function pickRandom<T>(items: T[]): T | undefined {
  if (items.length === 0) return undefined;
  return items[Math.floor(Math.random() * items.length)];
}

function shareTag(a: Recipe, b: Recipe): boolean {
  return a.tags.some((tag) => b.tags.includes(tag));
}

function otherThan(pool: Recipe[], current: Recipe): Recipe[] {
  return pool.filter((recipe) => recipe.id !== current.id);
}

/**
 * "Algo parecido" (wantOverlap=true) / "Algo diferente" (wantOverlap=false).
 * Never no-ops and never re-shows the current recipe if any alternative exists.
 * `pool` is always the real fetched catalog — no local-mock fallback here,
 * so a caller can't silently end up recommending fake data.
 */
export function pickByTagOverlap(current: Recipe, wantOverlap: boolean, pool: Recipe[]): Recipe {
  const candidates = otherThan(pool, current).filter((recipe) => shareTag(recipe, current) === wantOverlap);
  return pickRandom(candidates) ?? pickRandom(otherThan(pool, current)) ?? current;
}

/**
 * "Más simple" (direction='down') / "Más elaborado" (direction='up').
 * Saturates at the ends of the complexity scale instead of wrapping.
 */
export function pickByComplexityStep(current: Recipe, direction: 'down' | 'up', pool: Recipe[]): Recipe {
  const currentRank = COMPLEXITY_ORDER.indexOf(current.complexity);
  const delta = direction === 'down' ? -1 : 1;
  const targetRank = Math.min(Math.max(currentRank + delta, 0), COMPLEXITY_ORDER.length - 1);
  const targetComplexity = COMPLEXITY_ORDER[targetRank];
  const candidates = otherThan(pool, current).filter((recipe) => recipe.complexity === targetComplexity);
  return pickRandom(candidates) ?? pickRandom(otherThan(pool, current)) ?? current;
}

/**
 * Builds the candidate pool for Home's "Recomendame algo" CTA: the catalog
 * narrowed by whichever preference chips are active, falling back to the
 * full catalog when a combination matches nothing — the CTA must never
 * dead-end just because the user picked an unlucky combination of filters.
 */
export function buildRecommendationPool(filters: CatalogFilters, pool: Recipe[]): Recipe[] {
  const filtered = filterCatalog(pool, filters);
  return filtered.length > 0 ? filtered : pool;
}

export function pickRecommendation(filters: CatalogFilters, pool: Recipe[]): Recipe {
  const candidates = buildRecommendationPool(filters, pool);
  const choice = pickRandom(candidates);
  if (!choice) {
    throw new Error('No hay recetas disponibles para recomendar.');
  }
  return choice;
}
