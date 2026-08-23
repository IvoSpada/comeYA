import { useCallback, useEffect, useState } from 'react';
import { fetchCatalogRecipes } from '@/lib/api/recipes';
import { cacheRecipes } from '@/lib/recipes/recipe-cache';
import type { Recipe } from '@/lib/recipes/types';

interface UseCatalogResult {
  recipes: Recipe[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * Tab screens stay mounted once visited, so a recipe saved from another tab
 * would otherwise never show up in an already-mounted Home/Recetas until a
 * full app reload. Anything that adds one of the user's own recipes calls
 * `invalidateCatalog()` and every live `useCatalog` refetches.
 */
let catalogVersion = 0;
const versionListeners = new Set<() => void>();

export function invalidateCatalog(): void {
  catalogVersion += 1;
  for (const listener of versionListeners) listener();
}

/** Fetches the real DB catalog (GET /recipes) — shared by Home and Recetas so both stay in sync with one load/error/retry story. */
export function useCatalog(): UseCatalogResult {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [version, setVersion] = useState(catalogVersion);

  useEffect(() => {
    const listener = () => setVersion(catalogVersion);
    versionListeners.add(listener);
    return () => {
      versionListeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchCatalogRecipes()
      .then((fetched) => {
        if (!active) return;
        cacheRecipes(fetched);
        setRecipes(fetched);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'No pudimos cargar las recetas.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // `version` bumps when another screen saves a recipe — keeps the list fresh
    // without flipping back to the loading state (the stale list stays visible).
  }, [reloadToken, version]);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((n) => n + 1);
  }, []);

  return { recipes, loading, error, reload };
}
