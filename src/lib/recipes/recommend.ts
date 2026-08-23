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
 * Picks at random from an ALREADY-FILTERED pool. There is deliberately no
 * fallback to the unfiltered catalog: the filters have to actually bite, so
 * when a combination matches nothing the caller disables the CTA and says why
 * instead of silently recommending something that ignores the filters.
 */
export function pickRecommendation(pool: Recipe[]): Recipe {
  const choice = pickRandom(pool);
  if (!choice) {
    throw new Error('No hay recetas disponibles para recomendar.');
  }
  return choice;
}
