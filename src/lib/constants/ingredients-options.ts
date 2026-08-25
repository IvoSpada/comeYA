/**
 * Fixed checklist for Home's "Más filtros" ingredients modal.
 *
 * El match es por substring sobre los ingredientes de la receta (en el backend,
 * `ingredients::text ILIKE '%carne%'`), así que "Carne" es a propósito el caso
 * amplio — incluye las que usan carne picada — y "Carne picada" el acotado.
 */
export const COMMON_INGREDIENTS = [
  'Pollo',
  'Carne',
  'Carne picada',
  'Huevo',
  'Papa',
  'Cebolla',
  'Tomate',
  'Queso',
  'Arroz',
  'Fideos',
  'Lentejas',
  'Zanahoria',
  'Espinaca',
] as const;
