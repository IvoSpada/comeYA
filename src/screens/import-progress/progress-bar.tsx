import { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { makeStyles } from '@/lib/theme/make-styles';
import { radii } from '@/lib/theme/tokens';

interface ProgressBarProps {
  /** 0 a 1. Los valores fuera de rango se recortan. */
  ratio: number;
}

const HEIGHT = 8;

/**
 * Barra de avance. La transición es animada a propósito: los pasos duran cosas
 * muy distintas (Cobalt ~2s, Gemini ~20s) y sin animación la barra pega saltos
 * secos que se leen como un glitch.
 *
 * `useNativeDriver: false` porque lo que se anima es el ancho, que es una
 * propiedad de layout — no se puede mandar al hilo nativo.
 */
export function ProgressBar({ ratio }: ProgressBarProps) {
  const styles = useStyles();
  const clamped = Math.min(Math.max(ratio, 0), 1);
  const value = useRef(new Animated.Value(clamped)).current;

  useEffect(() => {
    Animated.timing(value, { toValue: clamped, duration: 400, useNativeDriver: false }).start();
  }, [clamped, value]);

  const width = value.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ now: Math.round(clamped * 100), min: 0, max: 100 }}>
      <Animated.View style={[styles.fill, { width }]} />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  track: {
    height: HEIGHT,
    borderRadius: radii.pill,
    backgroundColor: c.surfaceMuted,
    overflow: 'hidden',
  },
  fill: {
    height: HEIGHT,
    borderRadius: radii.pill,
    backgroundColor: c.primary,
  },
}));
