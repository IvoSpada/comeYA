import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { makeStyles } from '@/lib/theme/make-styles';
import { radii, spacing } from '@/lib/theme/tokens';
import { SectionLabel } from '@/components/branding/section-label';

/** Anchos variados para que no parezca una grilla, en % del ancho disponible. */
const INGREDIENT_WIDTHS = ['82%', '64%', '75%', '58%', '70%'] as const;
const STEP_WIDTHS = ['100%', '92%', '100%', '78%'] as const;

/**
 * Lo que ocupa el lugar de ingredientes y pasos mientras llega el cuerpo de la
 * receta.
 *
 * La lista manda sólo los campos de la card (18 KB por página en vez de 120),
 * así que al abrir el detalle faltan `ingredients` y `steps`. En vez de tapar
 * la pantalla entera con un spinner, la cabecera se dibuja al instante con lo
 * que la lista ya tenía y esto marca el hueco: se ve la receta llenándose.
 */
export function BodySkeleton() {
  const styles = useStyles();
  const pulse = useSharedValue(0.4);

  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [pulse]);

  const shimmer = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <View style={styles.root} accessibilityLabel="Cargando la receta">
      <View style={styles.section}>
        <SectionLabel>Ingredientes</SectionLabel>
        {INGREDIENT_WIDTHS.map((width, index) => (
          <Animated.View key={index} style={[styles.line, { width }, shimmer]} />
        ))}
      </View>

      <View style={styles.section}>
        <SectionLabel>Paso a paso</SectionLabel>
        {STEP_WIDTHS.map((width, index) => (
          <Animated.View key={index} style={[styles.block, { width }, shimmer]} />
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { gap: spacing['2xl'] },
  section: { gap: spacing.sm },
  line: { height: 16, borderRadius: radii.sm, backgroundColor: c.surfaceMuted },
  block: { height: 44, borderRadius: radii.sm, backgroundColor: c.surfaceMuted },
}));
