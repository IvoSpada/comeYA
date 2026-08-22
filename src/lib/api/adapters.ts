import type { Recipe, RecipeComplexity, User } from '../recipes/types';

const VALID_COMPLEXITIES: RecipeComplexity[] = ['simple', 'medio', 'complejo'];

/**
 * Defensive against a backend contract change: anything not exactly one of
 * the 3 known values falls back to 'medio' rather than propagating
 * undefined/garbage into badge rendering. Applies at every untrusted-data
 * boundary, not just the import adapter below.
 */
export function normalizeComplexity(value: unknown): RecipeComplexity {
  return VALID_COMPLEXITIES.includes(value as RecipeComplexity) ? (value as RecipeComplexity) : 'medio';
}

interface RawUserRow {
  id?: unknown;
  email?: unknown;
  name?: unknown;
  avatarUrl?: unknown;
  avatar_url?: unknown;
  picture?: unknown;
  plan?: unknown;
  createdAt?: unknown;
  created_at?: unknown;
}

/**
 * The ONLY place backend user rows (snake_case Postgres columns) get mapped
 * to the app's `User` type. Nothing else should do ad-hoc field mapping.
 */
export function normalizeUser(raw: RawUserRow): User {
  const email = typeof raw.email === 'string' ? raw.email : '';
  const emailLocalPart = email.includes('@') ? email.split('@')[0] : undefined;

  return {
    id: String(raw.id ?? ''),
    email,
    name: (typeof raw.name === 'string' && raw.name) || emailLocalPart || 'Usuario',
    avatarUrl:
      (typeof raw.avatarUrl === 'string' && raw.avatarUrl) ||
      (typeof raw.avatar_url === 'string' && raw.avatar_url) ||
      (typeof raw.picture === 'string' && raw.picture) ||
      null,
    plan: raw.plan === 'premium' ? 'premium' : 'free',
    createdAt:
      (typeof raw.createdAt === 'string' && raw.createdAt) ||
      (typeof raw.created_at === 'string' && raw.created_at) ||
      new Date().toISOString(),
  };
}

/**
 * A raw ingredient entry as stored in the `recipes.ingredients` jsonb column.
 * Two conventions coexist in the real data: the AI-import pipeline writes
 * `{ item, amount }`, while the seeded catalog uses `{ name, quantity }` or
 * `{ name, amount }`. All three are pre-formatted display strings, never a
 * separate numeric quantity + unit — every ingredient's displayed amount
 * comes through `amountLabel`, matching the import-only rule this adapter
 * used to apply, now extended to every recipe source.
 */
interface RawIngredientRow {
  item?: string;
  name?: string;
  amount?: string;
  quantity?: string;
}

/** A raw `recipes` table row, as returned by GET /recipes, GET /recipes/:id, and POST /recipes/import. Same shape everywhere. */
export interface RawRecipeRow {
  id: string | number;
  title: string;
  image_url?: string | null;
  complexity: unknown;
  time_minutes: number;
  tools?: string[] | null;
  tags?: string[] | null;
  ingredients: RawIngredientRow[] | null;
  steps: string[] | null;
  /** `calories` comes back as a real number (integer column); the others come back as strings (Postgres `numeric`). */
  calories?: number | string | null;
  protein_g?: number | string | null;
  carbs_g?: number | string | null;
  fat_g?: number | string | null;
  /** 'catalog' | 'user_manual' | 'user_reel' | 'ai_generated' — anything but 'catalog' collapses to the app's 'user'. */
  source?: string;
}

function toFiniteNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

/**
 * The ONLY place a raw `recipes` row (from any of the three endpoints above)
 * gets mapped to the app's `Recipe` type.
 */
export function adaptRecipeRow(raw: RawRecipeRow): Recipe {
  const timeMinutes = Number(raw.time_minutes);
  const calories = toFiniteNumber(raw.calories);
  const protein = toFiniteNumber(raw.protein_g);
  const carbs = toFiniteNumber(raw.carbs_g);
  const fat = toFiniteNumber(raw.fat_g);
  const hasFullMacros = calories !== null && protein !== null && carbs !== null && fat !== null;

  return {
    id: String(raw.id),
    title: raw.title || 'Receta',
    imageUrl: raw.image_url ?? null,
    complexity: normalizeComplexity(raw.complexity),
    timeMinutes: Number.isFinite(timeMinutes) ? timeMinutes : 30,
    tools: raw.tools ?? [],
    tags: raw.tags ?? [],
    macros: hasFullMacros ? { calories: calories!, protein: protein!, carbs: carbs!, fat: fat! } : undefined,
    source: raw.source === 'catalog' ? 'catalog' : 'user',
    ingredients: (raw.ingredients ?? []).map((ingredient) => ({
      name: ingredient.name || ingredient.item || 'Ingrediente',
      quantity: 0,
      unit: '',
      amountLabel: ingredient.amount || ingredient.quantity || '',
    })),
    steps: raw.steps ?? [],
  };
}
