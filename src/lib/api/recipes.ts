import { ApiError, fetchJSON } from './client';
import { postEventStream } from './event-stream';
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

/** Los pasos que informa `/recipes/import/stream`, en el orden en que ocurren. */
export type ImportStageId = 'cobalt' | 'download' | 'ai_upload' | 'ai_processing' | 'ai_analyze' | 'saving';

const STAGE_IDS: readonly ImportStageId[] = [
  'cobalt',
  'download',
  'ai_upload',
  'ai_processing',
  'ai_analyze',
  'saving',
];

/**
 * "Arrancó tal paso". Los campos de detalle son opcionales porque dependen del
 * paso: `bytes` sólo viaja al subir el video, y `attempt`/`attempts` sólo en
 * los pasos que reintentan (el poll de Gemini y la cadena de API keys).
 */
export interface ImportStageEvent {
  stage: ImportStageId;
  bytes?: number;
  attempt?: number;
  attempts?: number;
}

/**
 * El backend puede agregar pasos o datos nuevos sin que esta app se entere: lo
 * que no reconoce se descarta acá en vez de romper la pantalla de progreso.
 */
function parseStageEvent(raw: Record<string, unknown>): ImportStageEvent | null {
  const stage = raw.stage;
  if (typeof stage !== 'string' || !STAGE_IDS.includes(stage as ImportStageId)) return null;

  const numberOr = (value: unknown): number | undefined =>
    typeof value === 'number' && Number.isFinite(value) ? value : undefined;

  return {
    stage: stage as ImportStageId,
    bytes: numberOr(raw.bytes),
    attempt: numberOr(raw.attempt),
    attempts: numberOr(raw.attempts),
  };
}

/**
 * POST /recipes/import/stream — la misma importación que `importRecipeFromUrl`,
 * pero avisando por dónde va: `onStage` se llama al entrar en cada paso del
 * pipeline (Cobalt, descarga, Gemini, guardado).
 *
 * Si el backend todavía no tiene la ruta de progreso, cae solo a la importación
 * clásica: la receta se trae igual, sólo que sin detalle mientras tanto.
 */
export async function streamImportRecipe(url: string, onStage: (event: ImportStageEvent) => void): Promise<Recipe> {
  const token = await getStoredToken();
  if (!token) {
    throw new Error('Debés iniciar sesión para guardar recetas');
  }

  // En un objeto y no en dos `let` sueltos: TypeScript no sigue las
  // asignaciones hechas adentro del callback, y con variables sueltas las
  // daría por nulas después del await.
  const result: {
    recipe: Recipe | null;
    failure: { error: string; code?: string; status?: number } | null;
  } = { recipe: null, failure: null };

  try {
    await postEventStream('/recipes/import/stream', {
      token,
      body: { url },
      onEvent: (event) => {
        if (event.type === 'stage') {
          const stage = parseStageEvent(event);
          if (stage) onStage(stage);
          return;
        }
        if (event.type === 'done') {
          result.recipe = adaptRecipeRow(event.recipe as RawRecipeRow);
          return;
        }
        if (event.type === 'error') {
          result.failure = {
            error: typeof event.error === 'string' ? event.error : 'No pudimos importar esa receta.',
            code: typeof event.code === 'string' ? event.code : undefined,
            status: typeof event.status === 'number' ? event.status : undefined,
          };
        }
      },
    });
  } catch (error) {
    // Backend sin la ruta de progreso (todavía no deployado): se importa igual,
    // a ciegas. Peor experiencia, pero nunca un "no se puede importar".
    if (error instanceof ApiError && error.status === 404) {
      return importRecipeFromUrl(url);
    }
    throw error;
  }

  if (result.failure) {
    throw new ApiError(result.failure.error, result.failure.status, { code: result.failure.code });
  }
  if (!result.recipe) {
    throw new ApiError('La importación terminó sin devolver la receta. Probá de nuevo.');
  }
  return result.recipe;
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
