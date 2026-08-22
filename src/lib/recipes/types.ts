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

export interface Recipe {
  id: string;
  title: string;
  /** null when AI-imported — the backend doesn't attach an image */
  imageUrl: string | null;
  complexity: RecipeComplexity;
  timeMinutes: number;
  /** e.g. ['horno'] — can be empty */
  tools: string[];
  /** free-text categorization, drives the "algo parecido/diferente" logic */
  tags: string[];
  /** absent for AI-imported recipes — the backend doesn't compute macros yet */
  macros?: RecipeMacros;
  source: RecipeSource;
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
