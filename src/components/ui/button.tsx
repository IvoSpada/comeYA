import { ActivityIndicator, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { makeStyles } from '@/lib/theme/make-styles';
import type { Palette } from '@/lib/theme/palettes';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing, minTapSize } from '@/lib/theme/tokens';
import { Text } from './text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
type Size = 'md' | 'lg';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  accessibilityHint?: string;
}

/**
 * El mapa de variantes depende de la paleta activa, asi que es una funcion y no
 * una constante: como constante quedaba congelado con los colores del tema
 * claro y el boton seguia blanco en modo oscuro.
 */
function variantStyles(c: Palette): Record<Variant, { bg: string; fg: string; border?: string }> {
  return {
    primary: { bg: c.primary, fg: c.onPrimary },
    secondary: { bg: c.surfaceMuted, fg: c.ink },
    ghost: { bg: 'transparent', fg: c.primary, border: c.border },
    danger: { bg: c.dangerSoft, fg: c.danger },
    success: { bg: c.accent, fg: c.onPrimary },
  };
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  icon,
  accessibilityHint,
}: ButtonProps) {
  const colors = useColors();
  const styles = useStyles();
  const isDisabled = disabled || loading;
  const palette = variantStyles(colors)[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        size === 'lg' ? styles.lg : styles.md,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border ?? 'transparent',
          borderWidth: palette.border ? 1 : 0,
          opacity: isDisabled ? 0.55 : pressed ? 0.85 : 1,
          width: fullWidth ? '100%' : undefined,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <View style={styles.content}>
          {icon ? <Ionicons name={icon} size={18} color={palette.fg} style={styles.icon} /> : null}
          <Text variant="label" color={palette.fg}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  base: {
    minHeight: minTapSize,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing['2xl'],
  },
  md: { minHeight: minTapSize },
  lg: { minHeight: minTapSize + 8, paddingHorizontal: spacing['3xl'] },
  content: { flexDirection: 'row', alignItems: 'center' },
  icon: { marginRight: spacing.sm },
}));
