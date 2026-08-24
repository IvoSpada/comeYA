/**
 * Las recetas que el Inicio ya recomendó en esta sesión.
 *
 * Sin esto, `ORDER BY random()` sobre un pool chico repite enseguida: con
 * "Argentina + complejo" quedan 33 recetas y la segunda o tercera vez que
 * tocás Comida ya viste la misma. Con el pool entero (12.675) también repite,
 * sólo que más espaciado — y repetir es exactamente lo que rompe la sensación
 * de "elegime algo nuevo".
 *
 * Vive en memoria del módulo a propósito: el pedido es que dure la sesión y se
 * borre al reiniciar la app. No hace falta AsyncStorage ni una tabla — es el
 * lugar más rápido y el que tiene la duración correcta de fábrica. También se
 * limpia al cerrar sesión (`resetSeenRecommendations` desde el auth-context),
 * así el próximo usuario no arranca con el historial del anterior.
 *
 * El descarte lo hace Postgres: los ids viajan en `excludeId` y salen del
 * `WHERE`, así el `random()` elige entre las que quedan en vez de que el
 * cliente pida y descarte.
 */

/**
 * Cuántos ids se mandan al backend. El querystring va comprimido
 * (`excludeId=id1,id2,…`), así que 120 ids son ~4,4 KB de URL: bien lejos del
 * límite de un GET y suficiente para que no se repita nada en una sesión
 * normal. Si alguien pide más de 120 recomendaciones seguidas, las más viejas
 * vuelven a entrar al sorteo — que a esa altura es lo razonable.
 */
const MAX_EXCLUDED = 120;

/** Orden de inserción: el `Set` conserva el orden, así que el más viejo sale primero. */
let seen = new Set<string>();

/** Registra una receta recién recomendada para que no vuelva a salir. */
export function rememberRecommendation(id: string): void {
  // Se borra y se vuelve a poner: si ya estaba, pasa a ser la más reciente y
  // no se la lleva el recorte de los más viejos.
  seen.delete(id);
  seen.add(id);

  while (seen.size > MAX_EXCLUDED) {
    const oldest = seen.values().next().value;
    if (oldest === undefined) break;
    seen.delete(oldest);
  }
}

/** Los ids a excluir, del más viejo al más nuevo. */
export function getSeenRecommendations(): string[] {
  return [...seen];
}

/**
 * Vuelve a poner todo en el sorteo. Se usa cuando los filtros se quedaron sin
 * candidatas nuevas: es mejor volver a empezar y avisar que devolver "no hay
 * ninguna receta" cuando en realidad hay, sólo que ya se vieron.
 */
export function resetSeenRecommendations(): void {
  seen = new Set();
}
