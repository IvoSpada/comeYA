/**
 * Cuántas recetas se muestran por página en el catálogo.
 *
 * Es el único lugar donde se toca: lo usan el hook que pide las páginas al
 * backend (`useCatalog`) y el listado de favoritas, que pagina en memoria.
 * Subirlo o bajarlo no cambia nada más — el backend acepta cualquier `limit`
 * hasta 200 y devuelve el total para calcular la cantidad de páginas.
 *
 * 9 = una grilla de 3x3 en tablet. En teléfono la grilla es de 2 columnas, así
 * que son 9 recetas en 5 filas (la última con una sola): el ancho de columna
 * sigue siendo responsive y sólo cambia cuántas entran por página.
 */
export const CATALOG_PAGE_SIZE = 9;
