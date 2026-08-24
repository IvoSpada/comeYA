/**
 * Nombres de los países de origen de las recetas.
 *
 * El catálogo guarda el código ISO_A3 que trae el dataset (`recipes.country`),
 * no el nombre: la lista de países que se muestra sale de
 * `GET /recipes/countries`, así que esto es sólo la traducción a algo legible.
 * Un código que no esté acá se muestra tal cual, sin romper nada.
 */
const COUNTRY_NAMES: Record<string, string> = {
  ARG: 'Argentina',
  BOL: 'Bolivia',
  BRA: 'Brasil',
  CHL: 'Chile',
  COL: 'Colombia',
  CRI: 'Costa Rica',
  CUB: 'Cuba',
  DOM: 'República Dominicana',
  ECU: 'Ecuador',
  ESP: 'España',
  FRA: 'Francia',
  GTM: 'Guatemala',
  HND: 'Honduras',
  ITA: 'Italia',
  JPN: 'Japón',
  MEX: 'México',
  NIC: 'Nicaragua',
  PAN: 'Panamá',
  PER: 'Perú',
  PRI: 'Puerto Rico',
  PRY: 'Paraguay',
  SLV: 'El Salvador',
  URY: 'Uruguay',
  USA: 'Estados Unidos',
  VEN: 'Venezuela',
};

/**
 * El país que tiene botón propio en el Inicio. El resto vive detrás de
 * "Otros", que se arma con lo que devuelva la base.
 */
export const HOME_COUNTRY = 'ARG';

export function countryName(code: string): string {
  return COUNTRY_NAMES[code] ?? code;
}
