import { fetchJSON } from './client';
import { getStoredToken } from '../storage/secure-session';
import { capitalizeTitle } from './adapters';

export interface MealHistoryEntry {
  id: string;
  recipeId: string | null;
  recipeTitle: string;
  /** date, e.g. '2026-08-22' */
  eatenAt: string;
}

interface RawMealRow {
  id: string;
  recipe_id: string | null;
  recipe_title_snapshot: string;
  eaten_at: string;
}

function adaptMealRow(raw: RawMealRow): MealHistoryEntry {
  return {
    id: raw.id,
    recipeId: raw.recipe_id,
    recipeTitle: capitalizeTitle(raw.recipe_title_snapshot),
    eatenAt: raw.eaten_at,
  };
}

/** POST /meals — "Marcar como cocinado hoy" persists a real meal_history row. */
export async function recordMealEaten(recipeId: string, recipeTitle: string): Promise<void> {
  const token = await getStoredToken();
  if (!token) {
    throw new Error('Debés iniciar sesión para guardar tu historial');
  }
  await fetchJSON('/meals', {
    method: 'POST',
    token,
    body: JSON.stringify({ recipeId, recipeTitle }),
  });
}

interface EatenTodayResponse {
  ok: true;
  eatenToday: boolean;
  times: number;
}

/**
 * GET /meals/today — whether this recipe was already marked as cooked today.
 * The day comparison happens in SQL against CURRENT_DATE (the same clock that
 * wrote `eaten_at`), so it can't disagree with the device's timezone.
 */
export async function fetchEatenToday(recipeId: string): Promise<{ eatenToday: boolean; times: number }> {
  const token = await getStoredToken();
  if (!token) return { eatenToday: false, times: 0 };
  const data = await fetchJSON<EatenTodayResponse>(`/meals/today?recipeId=${encodeURIComponent(recipeId)}`, { token });
  return { eatenToday: data.eatenToday, times: data.times };
}

interface MealsResponse {
  ok: true;
  meals: RawMealRow[];
}

/** GET /meals — Home's "Tus últimas comidas", newest first. */
export async function fetchMealHistory(): Promise<MealHistoryEntry[]> {
  const token = await getStoredToken();
  if (!token) return [];
  const data = await fetchJSON<MealsResponse>('/meals', { token });
  return data.meals.map(adaptMealRow);
}
