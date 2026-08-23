import { fetchJSON } from './client';
import { adaptRecipeRow, type RawRecipeRow } from './adapters';
import { getStoredToken } from '../storage/secure-session';
import type { Recipe } from '../recipes/types';

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

/**
 * A recipe the assistant invented because nothing in the catalog fit. Same
 * shape as a `recipes` row EXCEPT it has no `id` — it doesn't exist in the DB
 * until the user saves it. Kept opaque and echoed back verbatim to
 * `saveChatRecipe`, which is what persists it.
 */
export type SuggestedRecipe = Omit<RawRecipeRow, 'id'>;

interface ChatApiResponse {
  ok: true;
  reply: string;
  recipe: RawRecipeRow | null;
  suggestion: SuggestedRecipe | null;
}

/**
 * POST /chat — real conversation with Gemini (gemini-3.5-flash-lite, its own
 * GEMINI_API_CHAT_KEY separate from the import pipeline's key). Returns at
 * most one of:
 *  - `recipe`: an existing catalog recipe the assistant matched (already saved,
 *    tappable), grounded server-side so it can never be hallucinated.
 *  - `suggestion`: a brand-new recipe it invented, NOT in the DB yet.
 */
export async function sendChatMessage(
  message: string,
  history: ChatHistoryTurn[]
): Promise<{ reply: string; recipe: Recipe | null; suggestion: SuggestedRecipe | null }> {
  const token = await getStoredToken();
  if (!token) {
    throw new Error('Debés iniciar sesión para chatear.');
  }
  const data = await fetchJSON<ChatApiResponse>('/chat', {
    method: 'POST',
    token,
    body: JSON.stringify({ message, history }),
  });
  return {
    reply: data.reply,
    recipe: data.recipe ? adaptRecipeRow(data.recipe) : null,
    suggestion: data.suggestion ?? null,
  };
}

interface SaveChatRecipeResponse {
  ok: true;
  recipe: RawRecipeRow;
}

/**
 * POST /recipes/from-chat — persists an assistant-invented recipe as the
 * user's own, stored exactly like a reel import (source 'user_reel'), so it
 * shows up under "Solo lo que yo subí" alongside the rest. Returns the saved
 * row, now with a real id.
 */
export async function saveChatRecipe(suggestion: SuggestedRecipe): Promise<Recipe> {
  const token = await getStoredToken();
  if (!token) {
    throw new Error('Debés iniciar sesión para guardar recetas.');
  }
  const data = await fetchJSON<SaveChatRecipeResponse>('/recipes/from-chat', {
    method: 'POST',
    token,
    body: JSON.stringify({ recipe: suggestion }),
  });
  return adaptRecipeRow(data.recipe);
}
