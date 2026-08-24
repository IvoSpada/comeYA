import type { Recipe, RecipeComplexity } from './types';

const COMPLEXITY_ORDER: RecipeComplexity[] = ['simple', 'medio', 'complejo'];

/**
 * Un escalón de complejidad: "más simple" (down) o "más elaborado" (up).
 * Satura en los extremos de la escala en vez de dar la vuelta, así "más
 * simple" sobre una receta simple sigue trayendo recetas simples.
 *
 * La elección de la receta en sí ya no vive acá: la hace Postgres
 * (`GET /recipes/recommend`, `ORDER BY random()`), porque con ~12.500 recetas
 * el front dejó de tener el catálogo entero en memoria para sortear. Lo que
 * queda es el criterio, que es lo que el backend necesita recibir.
 */
export function stepComplexity(current: RecipeComplexity, direction: 'down' | 'up'): RecipeComplexity {
  const currentRank = COMPLEXITY_ORDER.indexOf(current);
  const delta = direction === 'down' ? -1 : 1;
  const targetRank = Math.min(Math.max(currentRank + delta, 0), COMPLEXITY_ORDER.length - 1);
  return COMPLEXITY_ORDER[targetRank];
}

/**
 * Los tags con los que se le pide al backend "algo parecido" (que comparta
 * alguno) o "algo diferente" (que no comparta ninguno). Se recortan porque una
 * receta del catálogo puede traer muchos y el backend acota la lista igual.
 */
export function refineTags(recipe: Recipe): string[] {
  return recipe.tags.slice(0, 8);
}
