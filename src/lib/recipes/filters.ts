import type { Recipe, RecipeComplexity } from './types';

/** '15' ⇒ ≤15min; '30' ⇒ ≤30min (overlaps with '15' by design); '60plus' ⇒ ≥60min. */
export type TimeBand = '15' | '30' | '60plus';

export interface CatalogFilters {
  complexity?: RecipeComplexity | null;
  time?: TimeBand | null;
  /** common-ingredient strings the user selected in the "más filtros" modal */
  ingredients?: string[];
}

export function matchesComplexity(recipe: Recipe, complexity: RecipeComplexity | null | undefined): boolean {
  if (!complexity) return true;
  return recipe.complexity === complexity;
}

export function matchesTimeBand(recipe: Recipe, band: TimeBand | null | undefined): boolean {
  if (!band) return true;
  if (band === '15') return recipe.timeMinutes <= 15;
  if (band === '30') return recipe.timeMinutes <= 30;
  return recipe.timeMinutes >= 60;
}

/** A recipe matches if at least one of its ingredient names contains (case-insensitively) at least one selected ingredient. */
export function matchesIngredients(recipe: Recipe, selected: string[] | undefined): boolean {
  if (!selected || selected.length === 0) return true;
  const ingredientNames = recipe.ingredients.map((ingredient) => ingredient.name.toLowerCase());
  return selected.some((selectedName) => {
    const needle = selectedName.toLowerCase();
    return ingredientNames.some((name) => name.includes(needle));
  });
}

export function matchesSearch(recipe: Recipe, query: string): boolean {
  if (!query.trim()) return true;
  return recipe.title.toLowerCase().includes(query.trim().toLowerCase());
}

export function filterCatalog(pool: Recipe[], filters: CatalogFilters): Recipe[] {
  return pool.filter(
    (recipe) =>
      matchesComplexity(recipe, filters.complexity) &&
      matchesTimeBand(recipe, filters.time) &&
      matchesIngredients(recipe, filters.ingredients)
  );
}
