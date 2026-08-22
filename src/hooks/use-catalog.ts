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

/** Fetches the real DB catalog (GET /recipes) — shared by Home and Recetas so both stay in sync with one load/error/retry story. */
export function useCatalog(): UseCatalogResult {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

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
  }, [reloadToken]);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((n) => n + 1);
  }, []);

  return { recipes, loading, error, reload };
}
