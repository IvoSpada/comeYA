import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { makeStyles } from '@/lib/theme/make-styles';
import { radii, spacing, shadow } from '@/lib/theme/tokens';

interface CardProps {
  children: ReactNode;
  /** 'flat' for list rows (bordered, no shadow); 'raised' for emphasized single elements (shadow, no border). */
  variant?: 'flat' | 'raised';
  padding?: keyof typeof spacing;
  style?: ViewStyle;
}

export function Card({ children, variant = 'flat', padding = 'lg', style }: CardProps) {
  const styles = useStyles();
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

const useStyles = makeStyles((c) => ({
  base: {
    backgroundColor: c.surface,
    borderRadius: radii.lg,
  },
  flat: {
    borderWidth: 1,
    borderColor: c.border,
  },
  raised: {
    ...shadow.card,
  },
}));
