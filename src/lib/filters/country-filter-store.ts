import { useSyncExternalStore } from 'react';

/**
 * Selección de países de origen, compartida entre Inicio y Recetas.
 *
 * Es un store de módulo y no un contexto, igual que `favorites-store`: las dos
 * pantallas viven en tabs que quedan montadas, y si cada una tuviera su propio
 * useState el filtro de origen se contradeciría entre una y otra. La lista
 * vacía significa "todos los orígenes".
 *
 * `useSyncExternalStore` necesita un snapshot estable, así que cada mutación
 * reemplaza el array entero en vez de mutarlo.
 */
let selected: readonly string[] = [];

const listeners = new Set<() => void>();

function emit(next: readonly string[]): void {
  selected = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): readonly string[] {
  return selected;
}

export function toggleCountry(code: string): void {
  emit(selected.includes(code) ? selected.filter((item) => item !== code) : [...selected, code]);
}

export function setCountries(codes: readonly string[]): void {
  emit([...codes]);
}

export function clearCountries(): void {
  if (selected.length > 0) emit([]);
}

/** Se llama al cerrar sesión, para que el próximo usuario no herede el filtro. */
export function resetCountryFilter(): void {
  clearCountries();
}

export function useCountryFilter(): readonly string[] {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
