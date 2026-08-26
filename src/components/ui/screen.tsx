import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { PatternBackground } from './pattern-background';

interface ScreenProps {
  children: ReactNode;
  /** Tab screens only need 'top' (the tab bar covers the bottom); pushed screens need both. */
  edges?: Edge[];
  style?: ViewStyle;
  backgroundColor?: string;
  /**
   * Saca la textura de fondo. Para pantallas que ya tienen su propio fondo a
   * sangre (una foto de portada, por ejemplo), donde el patron solo ensucia.
   */
  plain?: boolean;
}

export function Screen({ children, edges = ['top'], style, backgroundColor, plain = false }: ScreenProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <SafeAreaView edges={edges} style={[styles.root, { backgroundColor: backgroundColor ?? colors.background }, style]}>
      {/* El patron va aca y no en cada pantalla: `Screen` es el envoltorio que
          todas usan, asi que con esto la textura sale consistente en toda la
          app y no hay que acordarse de agregarla al crear una pantalla nueva.
          Si el llamador paso un backgroundColor propio, el patron estorba. */}
      {!plain && !backgroundColor ? <PatternBackground /> : null}
      {/* El contenido va en su propia capa, por encima del SVG absoluto. */}
      <View style={styles.content}>{children}</View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1 },
  content: { flex: 1 },
}));
