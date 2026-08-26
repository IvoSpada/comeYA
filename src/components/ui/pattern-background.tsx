import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, Line, Pattern, Rect } from 'react-native-svg';

import { useTheme } from '@/lib/theme/theme-context';

/**
 * La textura de fondo de toda la app, en vez del liso.
 *
 * Es un `<Pattern>` de SVG: se define UN tile y el motor lo repite, asi que no
 * importa el tamaño de la pantalla — se dibuja una sola vez y no hay cientos de
 * Views. Vectorial, o sea nitido en cualquier densidad.
 *
 * El color sale de `c.pattern`, que es casi transparente en las dos paletas
 * (5% de opacidad). Esa es la unica razon por la que funciona igual en claro y
 * en oscuro: el trazo es tinta sobre crema en uno y crema sobre marron en el
 * otro, siempre al mismo contraste, sin necesidad de dos assets.
 *
 * `pointerEvents="none"` es obligatorio: sin eso el fondo se come los toques de
 * todo lo que tenga arriba.
 */

/** Lado del tile en px. Mas chico repite mas seguido y se lee como ruido. */
const TILE = 56;

function PatternBackgroundComponent() {
  const { colors, mode } = useTheme();

  // El id tiene que cambiar con el tema: si dos <Defs> comparten id, Android
  // se queda con el primero que monto y el patron no cambia de color al
  // alternar claro/oscuro.
  const id = `comeya-pattern-${mode}`;

  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <Pattern id={id} width={TILE} height={TILE} patternUnits="userSpaceOnUse">
          {/* Un cruce de cubiertos muy esquematico, apenas insinuado. */}
          <Line x1={14} y1={12} x2={14} y2={26} stroke={colors.pattern} strokeWidth={1.5} strokeLinecap="round" />
          <Line x1={10} y1={12} x2={10} y2={18} stroke={colors.pattern} strokeWidth={1.5} strokeLinecap="round" />
          <Line x1={18} y1={12} x2={18} y2={18} stroke={colors.pattern} strokeWidth={1.5} strokeLinecap="round" />

          {/* El "plato": un circulo hueco, desfasado para que no forme columnas. */}
          <Circle cx={40} cy={38} r={6} stroke={colors.pattern} strokeWidth={1.5} fill="none" />
          <Circle cx={40} cy={38} r={1.5} fill={colors.pattern} />

          {/* Dos puntos sueltos que rompen la grilla y la hacen menos obvia. */}
          <Circle cx={44} cy={10} r={1.5} fill={colors.pattern} />
          <Circle cx={8} cy={44} r={1.5} fill={colors.pattern} />
        </Pattern>
      </Defs>
      <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Memo: no depende de props, solo del tema. Sin esto se redibuja en cada render del padre. */
export const PatternBackground = memo(PatternBackgroundComponent);
