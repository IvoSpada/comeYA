import type { ReactNode } from 'react';
import { Text as RNText, StyleSheet, type TextStyle } from 'react-native';
import { colors } from '@/lib/theme/colors';
import { typography } from '@/lib/theme/tokens';

type Variant = keyof typeof typography;

interface TextProps {
  children: ReactNode;
  variant?: Variant;
  color?: string;
  weight?: TextStyle['fontWeight'];
  align?: TextStyle['textAlign'];
  numberOfLines?: number;
  style?: TextStyle;
}

export function Text({ children, variant = 'body', color = colors.ink, weight, align, numberOfLines, style }: TextProps) {
  return (
    <RNText
      numberOfLines={numberOfLines}
      style={[styles.base, typography[variant], { color, textAlign: align }, weight ? { fontWeight: weight } : null, style]}
    >
      {children}
    </RNText>
  );
}

const styles = StyleSheet.create({
  base: {},
});
