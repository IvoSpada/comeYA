import type { ReactNode } from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { colors } from '@/lib/theme/colors';

interface ScreenProps {
  children: ReactNode;
  /** Tab screens only need 'top' (the tab bar covers the bottom); pushed screens need both. */
  edges?: Edge[];
  style?: ViewStyle;
  backgroundColor?: string;
}

export function Screen({ children, edges = ['top'], style, backgroundColor }: ScreenProps) {
  return (
    <SafeAreaView edges={edges} style={[styles.root, { backgroundColor: backgroundColor ?? colors.background }, style]}>
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
