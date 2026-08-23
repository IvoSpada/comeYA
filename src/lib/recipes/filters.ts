import type { Recipe, RecipeComplexity } from './types';

/** '15' ⇒ ≤15min; '30' ⇒ ≤30min (overlaps with '15' by design); '60plus' ⇒ ≥60min. */
export type TimeBand = '15' | '30' | '60plus';

export interface CatalogFilters {
  complexity?: RecipeComplexity | null;
  time?: TimeBand | null;
  /** common-ingredient strings the user selected in the "más filtros" modal */
  ingredients?: string[];
  /** 'comida' (savory) or 'postre' (dessert) — see isDessertRecipe below */
  course?: MealCourse | null;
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

/**
 * A recipe matches only if it contains EVERY selected ingredient (AND, not OR):
 * picking "Pollo" + "Arroz" means recipes that have both. With nothing selected
 * the filter is inert.
 */
export function matchesIngredients(recipe: Recipe, selected: string[] | undefined): boolean {
  if (!selected || selected.length === 0) return true;
  const ingredientNames = recipe.ingredients.map((ingredient) => ingredient.name.toLowerCase());
  return selected.every((selectedName) => {
    const needle = selectedName.toLowerCase();
    return ingredientNames.some((name) => name.includes(needle));
  });
}

export function matchesSearch(recipe: Recipe, query: string): boolean {
  if (!query.trim()) return true;
  return recipe.title.toLowerCase().includes(query.trim().toLowerCase());
}

export type MealCourse = 'comida' | 'postre';

/** Tags the catalog seed consistently uses to mark a dessert — verified against the real 100-recipe catalog: catches every dessert with no false positives (e.g. "torta frita" is a savory fried snack and correctly stays out). */
const DESSERT_TAGS = new Set(['postre', 'dulce']);

export function isDessertRecipe(recipe: Recipe): boolean {
  return recipe.tags.some((tag) => DESSERT_TAGS.has(tag.toLowerCase()));
}

export function matchesCourse(recipe: Recipe, course: MealCourse | null | undefined): boolean {
  if (!course) return true;
  return isDessertRecipe(recipe) === (course === 'postre');
}

export function filterCatalog(pool: Recipe[], filters: CatalogFilters): Recipe[] {
  return pool.filter(
    (recipe) =>
      matchesComplexity(recipe, filters.complexity) &&
      matchesTimeBand(recipe, filters.time) &&
      matchesIngredients(recipe, filters.ingredients) &&
      matchesCourse(recipe, filters.course)
  );
}
