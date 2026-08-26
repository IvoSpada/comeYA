import { ApiError, fetchJSON } from './client';
import { adaptRecipeRow, adaptRecipeSummary, type RawRecipeRow, type RawRecipeSummaryRow } from './adapters';
import { getStoredToken } from '../storage/secure-session';
import type { CatalogFilters } from '../recipes/filters';
import type { Recipe, RecipeSummary } from '../recipes/types';

/**
 * Los filtros que viajan al backend. Desde que el catálogo tiene ~12.500
 * recetas sembradas, filtrar en el cliente dejó de ser viable (serían ~27 MB
 * por request), así que los resuelve Postgres y acá sólo se arma el
 * querystring.
 */
export interface CatalogQuery extends CatalogFilters {
  /** búsqueda por título */
  search?: string;
  /** solo las recetas que subió el usuario (necesita sesión) */
  onlyMine?: boolean;
  limit?: number;
  offset?: number;
  /** Fuerza el recuento total aunque no sea la primera página (ver `total` abajo). */
  withTotal?: boolean;
  /** para los tiles de refinamiento: excluye la receta que se está mostrando */
  excludeId?: string;
  /**
   * Recetas que no queremos que vuelvan a salir sorteadas. El Inicio manda acá
   * las que ya recomendó en la sesión (ver lib/recipes/seen-recommendations).
   */
  excludeIds?: string[];
  /** "algo parecido": comparte alguno de estos tags */
  tags?: string[];
  /** "algo diferente": no comparte ninguno de estos tags */
  notTags?: string[];
}

function buildQuery(query: CatalogQuery): string {
  const params = new URLSearchParams();

  if (query.complexity) params.append('complexity', query.complexity);
  if (query.time) params.append('time', query.time);
  if (query.course) params.append('course', query.course);
  if (query.search?.trim()) params.append('q', query.search.trim());
  if (query.onlyMine) params.append('onlyMine', 'true');
  // Los dos excludes viajan en un solo parámetro separado por comas: el
  // backend lo parte igual y una lista de 120 ids ahorra ~1,2 KB de URL
  // respecto de repetir `&excludeId=` en cada uno.
  const excluded = [...(query.excludeId ? [query.excludeId] : []), ...(query.excludeIds ?? [])];
  if (excluded.length > 0) params.append('excludeId', excluded.join(','));
  if (query.limit !== undefined) params.append('limit', String(query.limit));
  if (query.offset) params.append('offset', String(query.offset));
  if (query.withTotal) params.append('withTotal', '1');

  for (const code of query.countries ?? []) params.append('country', code);
  for (const ingredient of query.ingredients ?? []) params.append('ingredient', ingredient);
  for (const tag of query.tags ?? []) params.append('tag', tag);
  for (const tag of query.notTags ?? []) params.append('notTag', tag);

  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}

interface CatalogResponse {
  ok: true;
  recipes: RawRecipeSummaryRow[];
  /** null cuando el backend no lo recalculó (páginas 2+) — ver `CatalogPage.total`. */
  total: number | null;
}

export interface CatalogPage {
  recipes: RecipeSummary[];
  /**
   * Cuántas recetas cumplen los filtros en total, no cuántas vinieron en esta
   * página. `null` significa "no lo recalculé": el backend solo cuenta en la
   * primera página porque es un scan completo y el total no cambia mientras se
   * pagina la misma búsqueda. El llamador conserva el que ya tenía.
   */
  total: number | null;
}

/**
 * GET /recipes — una página del catálogo, más las recetas propias del usuario
 * cuando hay token (el backend agrega `OR user_id = <usuario>` sólo si ve un
 * Authorization válido). Anónimo, esto es sólo el catálogo. Que
 * `getStoredToken()` devuelva null antes del login es lo esperado, no un error.
 *
 * Devuelve `RecipeSummary`, no `Recipe`: la lista no trae pasos ni
 * ingredientes. El cuerpo se pide con `fetchRecipeById` al abrir el detalle.
 */
export async function fetchCatalogRecipes(query: CatalogQuery = {}): Promise<CatalogPage> {
  const token = await getStoredToken();
  const data = await fetchJSON<CatalogResponse>(`/recipes${buildQuery(query)}`, { token });
  return { recipes: data.recipes.map(adaptRecipeSummary), total: data.total ?? null };
}

/** Cuántas recetas cumplen los filtros, sin bajarse ninguna (`limit=0`). */
export async function fetchCatalogCount(query: CatalogQuery = {}): Promise<number> {
  const { total } = await fetchCatalogRecipes({ ...query, limit: 0 });
  return total ?? 0;
}

interface CourseCountsResponse {
  ok: true;
  comida: number;
  postre: number;
}

export interface CourseCounts {
  comida: number;
  postre: number;
}

/**
 * GET /recipes/counts — cuántas comidas y cuántos postres cumplen los filtros.
 *
 * Un solo request y un solo scan: el Inicio necesita los dos números para
 * habilitar cada botón, y antes pedía uno por curso.
 */
export async function fetchCourseCounts(query: CatalogQuery = {}): Promise<CourseCounts> {
  const token = await getStoredToken();
  const data = await fetchJSON<CourseCountsResponse>(`/recipes/counts${buildQuery(query)}`, { token });
  return { comida: data.comida ?? 0, postre: data.postre ?? 0 };
}

export interface CountryOption {
  /** código ISO_A3 tal cual está en la base */
  code: string;
  count: number;
}

interface CountriesResponse {
  ok: true;
  countries: CountryOption[];
}

/** GET /recipes/countries — los orígenes que realmente existen en el catálogo, con su conteo. */
export async function fetchCountries(): Promise<CountryOption[]> {
  const data = await fetchJSON<CountriesResponse>('/recipes/countries');
  return data.countries ?? [];
}

interface RecommendResponse {
  ok: true;
  recipe: RawRecipeRow | null;
  matches: number;
}

export interface Recommendation {
  recipe: Recipe | null;
  /** cuántas había para elegir — el Inicio lo usa para habilitar o no el botón */
  matches: number;
}

/**
 * GET /recipes/recommend — una receta al azar entre las que cumplen los
 * filtros. La elección la hace Postgres (`ORDER BY random()`) porque el front
 * ya no tiene el catálogo entero en memoria para sortear.
 */
export async function fetchRecommendation(query: CatalogQuery = {}): Promise<Recommendation> {
  const token = await getStoredToken();
  const data = await fetchJSON<RecommendResponse>(`/recipes/recommend${buildQuery(query)}`, { token });
  return { recipe: data.recipe ? adaptRecipeRow(data.recipe) : null, matches: data.matches ?? 0 };
}

interface RecipeByIdResponse {
  ok: true;
  recipe: RawRecipeRow;
}

/**
 * GET /recipes/:id — fallback de red para cuando la receta no está en la caché
 * local (reload, deep link). Devuelve null ante un 404.
 *
 * Manda el token: el backend ahora aplica en esta ruta la misma visibilidad que
 * en el listado (catálogo para todos, las propias solo para su dueño). Sin el
 * token, abrir una receta importada por vos devolvía 404.
 */
export async function fetchRecipeById(id: string): Promise<Recipe | null> {
  try {
    const token = await getStoredToken();
    const data = await fetchJSON<RecipeByIdResponse>(`/recipes/${id}`, { token });
    return adaptRecipeRow(data.recipe);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

interface ImportResponse {
  ok: true;
  recipe: RawRecipeRow;
}

/**
 * POST /recipes/import — the app's single AI-import entry point. Throws
 * before attempting any network call when there's no stored token, so the
 * failure is a clear message instead of an obscure 401. The backend saves
 * the recipe to the catalog automatically — there's no separate save step.
 */
export async function importRecipeFromUrl(url: string): Promise<Recipe> {
  const token = await getStoredToken();
  if (!token) {
    throw new Error('Debés iniciar sesión para guardar recetas');
  }
  const data = await fetchJSON<ImportResponse>('/recipes/import', {
    method: 'POST',
    token,
    body: JSON.stringify({ url }),
  });
  return adaptRecipeRow(data.recipe);
}

/**
 * POST /recipes/delete — borra una receta propia (import de reel/TikTok o del
 * chat con IA). El catálogo no se puede borrar: el backend filtra por
 * `user_id` y por `source <> 'catalog'`, así que ni siquiera hace falta
 * chequearlo acá — pero igual la UI sólo ofrece el botón en las propias.
 *
 * Es POST y no DELETE por lo mismo que el toggle de favoritos: mantiene los
 * métodos CORS permitidos en GET/POST/OPTIONS.
 */
export async function deleteRecipe(recipeId: string): Promise<void> {
  const token = await getStoredToken();
  if (!token) {
    throw new Error('Debés iniciar sesión para borrar una receta.');
  }
  await fetchJSON('/recipes/delete', {
    method: 'POST',
    token,
    body: JSON.stringify({ recipeId }),
  });
}
