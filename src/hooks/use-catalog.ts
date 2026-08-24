import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { fetchCatalogCount, fetchCatalogRecipes, type CatalogQuery } from '@/lib/api/recipes';
import { CATALOG_PAGE_SIZE } from '@/lib/constants/pagination';
import { cacheRecipeSummaries } from '@/lib/recipes/recipe-cache';
import type { RecipeSummary } from '@/lib/recipes/types';

/** Los filtros se tocan de a ráfagas (escribir en el buscador, tocar chips); esto evita una request por tecla. */
const DEBOUNCE_MS = 250;

interface UseCatalogResult {
  recipes: RecipeSummary[];
  /** cuántas cumplen los filtros en total, no cuántas se bajaron */
  total: number;
  /** página actual, empezando en 1 */
  page: number;
  totalPages: number;
  loading: boolean;
  error: string | null;
  reload: () => void;
  goToPage: (page: number) => void;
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

function subscribeToVersion(listener: () => void): () => void {
  versionListeners.add(listener);
  return () => {
    versionListeners.delete(listener);
  };
}

function getVersion(): number {
  return catalogVersion;
}

function useCatalogVersion(): number {
  return useSyncExternalStore(subscribeToVersion, getVersion, getVersion);
}

/**
 * Una página del catálogo filtrada por el backend.
 *
 * El catálogo pasó de un puñado de recetas a ~12.675 sembradas desde el
 * dataset, así que ya no se puede traer entero y filtrar en memoria: los
 * filtros viajan en el querystring y esto pide una página por vez. Las filas
 * son `RecipeSummary` — sin pasos ni ingredientes, que son el 83% del peso.
 *
 * Cada página REEMPLAZA a la anterior (navegación por páginas, no scroll
 * infinito): en memoria nunca hay más de `CATALOG_PAGE_SIZE` recetas.
 */
export function useCatalog(query: CatalogQuery = {}): UseCatalogResult {
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const version = useCatalogVersion();

  // Un cambio de filtros tiene que descartar la respuesta de los filtros
  // anteriores si llega tarde, o la lista muestra resultados de otra búsqueda.
  const requestId = useRef(0);
  const queryKey = JSON.stringify(query);

  // Se dispara sólo una vez por montaje: el primer pedido no espera el
  // debounce, que está para las ráfagas de tecleo, no para la carga inicial.
  const hasLoadedOnce = useRef(false);

  // Cambiar un filtro tiene que devolver a la página 1: la 47 de la búsqueda
  // anterior no significa nada en la nueva, y podría ni existir.
  const lastQueryKey = useRef(queryKey);
  if (lastQueryKey.current !== queryKey) {
    // El ref se actualiza siempre, aunque ya estemos en la 1: si no, un cambio
    // de filtro estando en la página 1 dejaba el ref viejo y la próxima vez que
    // el usuario avanzaba de página lo tiraba de vuelta a la 1.
    lastQueryKey.current = queryKey;
    if (page !== 1) setPage(1);
  }

  // Distingue "cambió el filtro" (ráfaga: hay que esperar) de "cambió la
  // página" (un click: hay que responder ya).
  const lastFetchedQueryKey = useRef<string | null>(null);

  useEffect(() => {
    const current = ++requestId.current;
    setLoading(true);

    const queryChanged = lastFetchedQueryKey.current !== queryKey;
    lastFetchedQueryKey.current = queryKey;

    const parsed: CatalogQuery = JSON.parse(queryKey);
    const offset = (page - 1) * CATALOG_PAGE_SIZE;

    const run = () => {
      // `withTotal` sólo en la primera página: contar es un scan completo y el
      // total no cambia mientras se pagina la misma búsqueda.
      fetchCatalogRecipes({ ...parsed, limit: CATALOG_PAGE_SIZE, offset, withTotal: page === 1 })
        .then((result) => {
          if (current !== requestId.current) return;
          cacheRecipeSummaries(result.recipes);
          setRecipes(result.recipes);
          if (result.total !== null) setTotal(result.total);
          setError(null);
          hasLoadedOnce.current = true;
        })
        .catch((err) => {
          if (current !== requestId.current) return;
          setError(err instanceof Error ? err.message : 'No pudimos cargar las recetas.');
        })
        .finally(() => {
          if (current === requestId.current) setLoading(false);
        });
    };

    // El debounce es sólo para las ráfagas de filtros. La carga inicial y los
    // cambios de página son gestos deliberados y se piden en el acto: hacer
    // esperar un cuarto de segundo al tocar "siguiente" se siente trabado.
    if (!hasLoadedOnce.current || !queryChanged) {
      run();
      return;
    }

    const timer = setTimeout(run, DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // `version` sube cuando otra pantalla guarda una receta.
  }, [queryKey, page, reloadToken, version]);

  const totalPages = Math.max(1, Math.ceil(total / CATALOG_PAGE_SIZE));

  const goToPage = useCallback(
    (next: number) => {
      setPage((current) => {
        const clamped = Math.min(Math.max(next, 1), totalPages);
        return clamped === current ? current : clamped;
      });
    },
    [totalPages]
  );

  const reload = useCallback(() => {
    setError(null);
    setReloadToken((n) => n + 1);
  }, []);

  return { recipes, total, page, totalPages, loading, error, reload, goToPage };
}

/**
 * Cuántas recetas subió el usuario.
 *
 * Store de módulo y no un hook con estado propio porque lo consumen Inicio y
 * Recetas, dos tabs que quedan montadas: con un `useState` por pantalla eran
 * dos requests idénticas, y las dos se repetían en cada invalidación.
 */
let ownCount = 0;
let ownCountLoadedFor = -1;
let ownCountInFlight: Promise<void> | null = null;
const ownCountListeners = new Set<() => void>();

function subscribeToOwnCount(listener: () => void): () => void {
  ownCountListeners.add(listener);
  return () => {
    ownCountListeners.delete(listener);
  };
}

function getOwnCount(): number {
  return ownCount;
}

function ensureOwnCount(version: number): void {
  if (ownCountLoadedFor === version || ownCountInFlight) return;

  ownCountInFlight = fetchCatalogCount({ onlyMine: true })
    .then((total) => {
      ownCount = total;
      ownCountLoadedFor = version;
      for (const listener of ownCountListeners) listener();
    })
    .catch(() => {
      // Sin sesión o sin red el contador queda en 0 y el tick deshabilitado,
      // que es exactamente lo que corresponde mostrar.
      ownCountLoadedFor = version;
    })
    .finally(() => {
      ownCountInFlight = null;
    });
}

/** Se llama al cerrar sesión: el próximo usuario no hereda el contador. */
export function resetOwnRecipeCount(): void {
  ownCount = 0;
  ownCountLoadedFor = -1;
  for (const listener of ownCountListeners) listener();
}

export function useOwnRecipeCount(): number {
  const version = useCatalogVersion();
  const count = useSyncExternalStore(subscribeToOwnCount, getOwnCount, getOwnCount);

  useEffect(() => {
    ensureOwnCount(version);
  }, [version]);

  return count;
}
