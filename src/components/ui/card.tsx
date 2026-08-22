import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { colors } from '@/lib/theme/colors';
import { radii, spacing, shadow } from '@/lib/theme/tokens';

interface CardProps {
  children: ReactNode;
  /** 'flat' for list rows (bordered, no shadow); 'raised' for emphasized single elements (shadow, no border). */
  variant?: 'flat' | 'raised';
  padding?: keyof typeof spacing;
  style?: ViewStyle;
}

export function Card({ children, variant = 'flat', padding = 'lg', style }: CardProps) {
  return (
    <View
      style={[
        styles.base,
        { padding: spacing[padding] },
        variant === 'flat' ? styles.flat : styles.raised,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
  },
  flat: {
    borderWidth: 1,
    borderColor: colors.border,
  },
  raised: {
    ...shadow.card,
  },
});
