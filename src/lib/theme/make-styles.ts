import { useMemo } from 'react';
import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

import { palettes, type Palette } from './palettes';
import { useColors } from './theme-context';

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

/**
 * Reemplaza a `StyleSheet.create` en todo componente que use color.
 *
 * El problema que resuelve: `const styles = StyleSheet.create({...})` a nivel de
 * modulo se evalua UNA vez, cuando se importa el archivo. Si adentro hay
 * `colors.surface`, ese color queda congelado para toda la vida del proceso y
 * cambiar de tema no lo mueve — que es exactamente por que el modo oscuro no
 * se puede agregar solo con un Context.
 *
 * Con esto, el estilo se arma en funcion de la paleta activa:
 *
 *   const useStyles = makeStyles((c) => ({
 *     card: { backgroundColor: c.surface },
 *   }));
 *
 *   function Card() {
 *     const styles = useStyles();   // <- adentro del componente
 *   }
 *
 * Las dos hojas (clara y oscura) se crean una sola vez al importar el modulo y
 * se cachean, asi que cambiar de tema no reconstruye nada: solo devuelve la
 * otra. `StyleSheet.create` se sigue usando por debajo.
 */
export function makeStyles<T extends NamedStyles<T>>(build: (colors: Palette) => T): () => T {
  const cache = new Map<Palette, T>();

  const forPalette = (palette: Palette): T => {
    const cached = cache.get(palette);
    if (cached) return cached;
    const sheet = StyleSheet.create(build(palette));
    cache.set(palette, sheet);
    return sheet;
  };

  // Precalienta las dos: evita construir la hoja durante el primer render del
  // modo oscuro, que es cuando mas se notaria.
  forPalette(palettes.light);
  forPalette(palettes.dark);

  return function useStyles(): T {
    const colors = useColors();
    return useMemo(() => forPalette(colors), [colors]);
  };
}
