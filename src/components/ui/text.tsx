import type { ReactNode } from 'react';
import { Text as RNText, type TextStyle } from 'react-native';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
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

export function Text({ children, variant = 'body', color, weight, align, numberOfLines, style }: TextProps) {
  const colors = useColors();
  const styles = useStyles();
  // El default depende del tema, asi que no puede vivir en la firma: en dark
  // `ink` es casi blanco y un valor fijo dejaria el texto negro sobre negro.
  const resolvedColor = color ?? colors.ink;
  return (
    <RNText
      numberOfLines={numberOfLines}
      style={[styles.base, typography[variant], { color: resolvedColor, textAlign: align }, weight ? { fontWeight: weight } : null, style]}
    >
      {children}
    </RNText>
  );
}

const useStyles = makeStyles((c) => ({
  base: {},
}));
