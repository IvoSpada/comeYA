import { useEffect, useSyncExternalStore } from 'react';
import { fetchFavorites, setFavorite } from '../api/favorites';
import { cacheRecipes } from '../recipes/recipe-cache';
import type { Recipe } from '../recipes/types';

interface FavoritesState {
  ids: ReadonlySet<string>;
  recipes: Recipe[];
  loaded: boolean;
  loading: boolean;
  /** Ids with a toggle request in flight, so the UI can disable that one control. */
  pending: ReadonlySet<string>;
}

/**
 * Module-level store rather than a context: favourites are read from several
 * unrelated screens (detail, chat, Recetas) and a plain store keeps them in
 * sync without threading a provider through every tree. `useSyncExternalStore`
 * needs a stable snapshot, so every mutation replaces the whole state object.
 */
let state: FavoritesState = {
  ids: new Set(),
  recipes: [],
  loaded: false,
  loading: false,
  pending: new Set(),
};

const listeners = new Set<() => void>();

function setState(next: Partial<FavoritesState>): void {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

let inFlight: Promise<void> | null = null;

/** Loads once per session; concurrent callers share the same request. */
export function ensureFavoritesLoaded(): Promise<void> {
  if (state.loaded || inFlight) return inFlight ?? Promise.resolve();
  setState({ loading: true });
  inFlight = fetchFavorites()
    .then((recipes) => {
      cacheRecipes(recipes);
      setState({ ids: new Set(recipes.map((r) => r.id)), recipes, loaded: true, loading: false });
    })
    .catch(() => {
      // Non-fatal on purpose: if favourites are unavailable the rest of the app
      // must keep working — the user just sees nothing favourited.
      setState({ loaded: true, loading: false });
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

export function reloadFavorites(): Promise<void> {
  setState({ loaded: false });
  inFlight = null;
  return ensureFavoritesLoaded();
}

/** Clears everything — call on logout so the next user doesn't inherit these. */
export function resetFavorites(): void {
  inFlight = null;
  setState({ ids: new Set(), recipes: [], loaded: false, loading: false, pending: new Set() });
}

/**
 * Optimistic toggle: flips locally first so the tap feels instant, then
 * reverts if the request fails. Throws so the caller can surface the error.
 */
export async function toggleFavorite(recipe: Recipe): Promise<boolean> {
  const id = recipe.id;
  if (state.pending.has(id)) return state.ids.has(id);

  const next = !state.ids.has(id);
  const optimisticIds = new Set(state.ids);
  const optimisticRecipes = next ? [recipe, ...state.recipes.filter((r) => r.id !== id)] : state.recipes.filter((r) => r.id !== id);
  if (next) optimisticIds.add(id);
  else optimisticIds.delete(id);

  const pending = new Set(state.pending);
  pending.add(id);
  setState({ ids: optimisticIds, recipes: optimisticRecipes, pending });

  try {
    await setFavorite(id, next);
    return next;
  } catch (err) {
    const revertedIds = new Set(state.ids);
    if (next) revertedIds.delete(id);
    else revertedIds.add(id);
    const revertedRecipes = next ? state.recipes.filter((r) => r.id !== id) : [recipe, ...state.recipes.filter((r) => r.id !== id)];
    setState({ ids: revertedIds, recipes: revertedRecipes });
    throw err;
  } finally {
    const donePending = new Set(state.pending);
    donePending.delete(id);
    setState({ pending: donePending });
  }
}

function getSnapshot(): FavoritesState {
  return state;
}

export interface UseFavoritesResult {
  favoriteIds: ReadonlySet<string>;
  favorites: Recipe[];
  loading: boolean;
  isFavorite: (recipeId: string) => boolean;
  isPending: (recipeId: string) => boolean;
  toggle: (recipe: Recipe) => Promise<boolean>;
}

export function useFavorites(): UseFavoritesResult {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    void ensureFavoritesLoaded();
  }, []);

  return {
    favoriteIds: snapshot.ids,
    favorites: snapshot.recipes,
    loading: snapshot.loading,
    isFavorite: (recipeId: string) => snapshot.ids.has(recipeId),
    isPending: (recipeId: string) => snapshot.pending.has(recipeId),
    toggle: toggleFavorite,
  };
}
