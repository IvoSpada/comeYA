export type RecipeComplexity = 'simple' | 'medio' | 'complejo';
export type RecipeSource = 'catalog' | 'user';

export interface RecipeMacros {
  /** kcal, for the WHOLE recipe, not per serving */
  calories: number;
  /** grams, whole recipe */
  protein: number;
  /** grams, whole recipe */
  carbs: number;
  /** grams, whole recipe */
  fat: number;
}

export interface RecipeIngredient {
  name: string;
  quantity: number;
  /** free text: 'g', 'ml', 'unidad', 'cda', etc. — not an enum */
  unit: string;
  /**
   * Pre-formatted display string (e.g. "200g", "a gusto"). When present, the UI
   * shows this INSTEAD of quantity+unit. Always present (and always the only
   * source of the displayed amount) for AI-imported recipes.
   */
  amountLabel?: string;
}

/**
 * What a list row carries: everything a `RecipeCard` draws, and nothing else.
 *
 * The catalog is ~12.675 recipes. `steps` + `ingredients` are 83% of a row's
 * weight and no card renders either, so `GET /recipes` returns only this —
 * 18 KB per page of 60 instead of 120 KB. The full body arrives from
 * `GET /recipes/:id` when the detail screen opens.
 */
export interface RecipeSummary {
  id: string;
  title: string;
  /** null when AI-imported — the backend doesn't attach an image */
  imageUrl: string | null;
  complexity: RecipeComplexity;
  timeMinutes: number;
  /** free-text categorization, drives the "algo parecido/diferente" logic */
  tags: string[];
  source: RecipeSource;
  /**
   * ISO_A3 country of origin ('ARG', 'ESP', 'MEX'…), from the seeded catalog.
   * null for the user's own recipes and for catalog rows the dataset didn't
   * label. Use `countryName()` from lib/constants/countries to display it.
   */
  country: string | null;
}

/**
 * A recipe with its body. Only `GET /recipes/:id`, `GET /recipes/recommend`
 * and `GET /favorites` return this — a list never does.
 *
 * Because it extends `RecipeSummary`, anything that only needs the card fields
 * accepts both, and the compiler flags exactly the places that need the body.
 */
export interface Recipe extends RecipeSummary {
  /** e.g. ['horno'] — can be empty */
  tools: string[];
  /** absent for AI-imported recipes — the backend doesn't compute macros yet */
  macros?: RecipeMacros;
  ingredients: RecipeIngredient[];
  /** ordered, plain text, one per array element */
  steps: string[];
}

export type UserPlan = 'free' | 'premium';

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  plan: UserPlan;
  /** ISO 8601 */
  createdAt: string;
}
