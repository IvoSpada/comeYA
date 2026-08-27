import { useEffect, useState, useSyncExternalStore } from 'react';
import { invalidateCatalog } from '@/hooks/use-catalog';
import { ApiError } from '../api/client';
import { streamImportRecipe, type ImportStageEvent, type ImportStageId } from '../api/recipes';
import { cacheRecipe } from '../recipes/recipe-cache';
import { ensureNotificationsAllowed } from '../notifications/import-notifications';
import type { Recipe } from '../recipes/types';

export type ImportStatus = 'idle' | 'running' | 'done' | 'error';

export interface ImportState {
  status: ImportStatus;
  /** El enlace que se está importando, para mostrarlo en la pantalla de progreso. */
  url: string | null;
  /** null mientras no llegó el primer evento, o si el backend no informa progreso. */
  stage: ImportStageId | null;
  detail: ImportStageEvent | null;
  startedAt: number | null;
  finishedAt: number | null;
  recipe: Recipe | null;
  error: string | null;
  /** Momento hasta el cual el backend pidió no importar de nuevo (tope de uso). */
  cooldownUntil: number | null;
  /** Cuánta gente está mirando la pantalla de progreso (0 o 1, pero se cuenta igual). */
  watchers: number;
  /** Sube uno por import. El avisador lo usa para no anunciar dos veces el mismo. */
  runId: number;
}

/**
 * El estado del import vive en un store de módulo y no en la pantalla de
 * Recetas, que es donde arrancaba antes.
 *
 * Motivo: ahora lo miran tres lugares distintos — el botón de Recetas, la
 * pantalla de progreso y el avisador que vive en la raíz — y el import tiene
 * que sobrevivir a que cualquiera de ellos se desmonte. Con el estado adentro
 * de una pantalla, cerrar el progreso mataba la única referencia al proceso.
 *
 * Mismo patrón que `favorites-store`: `useSyncExternalStore` necesita un
 * snapshot estable, así que cada cambio reemplaza el objeto entero.
 */
const initialState: ImportState = {
  status: 'idle',
  url: null,
  stage: null,
  detail: null,
  startedAt: null,
  finishedAt: null,
  recipe: null,
  error: null,
  cooldownUntil: null,
  watchers: 0,
  runId: 0,
};

let state: ImportState = initialState;
const listeners = new Set<() => void>();

function setState(next: Partial<ImportState>): void {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getState(): ImportState {
  return state;
}

export function useImport(): ImportState {
  return useSyncExternalStore(subscribe, getState, getState);
}

/**
 * Arranca la importación. No se espera: la promesa vive acá adentro, así que
 * quien la dispara puede navegar, cerrar la pantalla o cambiar de tab sin
 * cortar nada.
 */
export function startImport(url: string): void {
  // Dos imports a la vez no están soportados (el backend los limita igual) y
  // el segundo pisaría el progreso del primero.
  if (state.status === 'running') return;

  const runId = state.runId + 1;
  setState({
    status: 'running',
    url,
    stage: null,
    detail: null,
    startedAt: Date.now(),
    finishedAt: null,
    recipe: null,
    error: null,
    runId,
  });

  // Se pide acá y no al final: el permiso abre un diálogo del sistema, y
  // cuando el import termina la app puede estar en segundo plano — que es
  // justo el caso en el que la notificación hace falta.
  void ensureNotificationsAllowed();

  streamImportRecipe(url, (event) => {
    // Un evento de un import viejo (se reintentó mientras tanto) se descarta.
    if (state.runId !== runId) return;
    setState({ stage: event.stage, detail: event });
  })
    .then((recipe) => {
      if (state.runId !== runId) return;
      cacheRecipe(recipe);
      // Inicio y Recetas pueden estar montadas con la lista vieja.
      invalidateCatalog();
      setState({ status: 'done', recipe, stage: null, detail: null, finishedAt: Date.now() });
    })
    .catch((error: unknown) => {
      if (state.runId !== runId) return;
      // Un tope de uso se rechaza al instante, no después de los ~30s de
      // extracción: además del mensaje, apaga el botón lo que diga el backend.
      const cooldownUntil =
        error instanceof ApiError && error.isRateLimited
          ? Date.now() + (error.retryAfter ?? 300) * 1000
          : state.cooldownUntil;

      setState({
        status: 'error',
        stage: null,
        detail: null,
        finishedAt: Date.now(),
        error: error instanceof Error ? error.message : 'No pudimos extraer la receta.',
        cooldownUntil,
      });
    });
}

/** Vuelve a 'idle' después de un import terminado. No corta uno en curso. */
export function dismissImport(): void {
  if (state.status === 'running') return;
  setState({ status: 'idle', url: null, stage: null, detail: null, recipe: null, error: null });
}

/** Se llama al cerrar sesión: el próximo usuario no hereda nada de esto. */
export function resetImport(): void {
  // El runId sube a propósito: si había un import corriendo, su respuesta va a
  // llegar con un id viejo y se descarta, en vez de aparecerle al usuario que
  // entre después.
  state = { ...initialState, runId: state.runId + 1 };
  for (const listener of listeners) listener();
}

/**
 * Registra que la pantalla de progreso está abierta, mientras esté montada.
 *
 * Lo usa el avisador para NO tapar con un toast la misma información que la
 * persona ya está mirando en pantalla completa.
 */
export function useProgressViewer(): void {
  useEffect(() => {
    setState({ watchers: state.watchers + 1 });
    return () => setState({ watchers: Math.max(0, state.watchers - 1) });
  }, []);
}

/** Segundos que faltan del tope de uso; 0 cuando ya se puede importar de nuevo. */
export function useImportCooldown(): number {
  const { cooldownUntil } = useImport();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!cooldownUntil) return;
    setNow(Date.now());
    if (cooldownUntil <= Date.now()) return;

    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= cooldownUntil) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownUntil]);

  if (!cooldownUntil) return 0;
  return Math.max(0, Math.ceil((cooldownUntil - now) / 1000));
}

/**
 * Segundos desde que arrancó el import. Es lo único de la pantalla de progreso
 * que se mueve solo entre paso y paso, y sin eso los ~20s de Gemini parecen un
 * cuelgue.
 */
export function useImportElapsed(): number {
  const { startedAt, finishedAt, status } = useImport();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (status !== 'running') return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [status]);

  if (!startedAt) return 0;
  return Math.max(0, Math.round(((finishedAt ?? now) - startedAt) / 1000));
}

/** 78 -> "1:18". Un contador en minutos se lee mejor que "78s". */
export function formatElapsed(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}
