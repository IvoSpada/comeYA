import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { minTapSize, radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

interface CheckboxProps {
  label: string;
  checked: boolean;
  onPress: () => void;
  disabled?: boolean;
  /** Contador opcional a la derecha, p.ej. la cantidad de recetas que matchean. */
  count?: number;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Fila con tilde. Vivía duplicada en cuatro lugares (los dos ticks de Recetas,
 * el de Inicio y las filas del sheet de ingredientes); esto la unifica para que
 * todas se vean y se comporten igual.
 */
export function Checkbox({
  label,
  checked,
  onPress,
  disabled = false,
  count,
  accessibilityLabel,
  style,
}: CheckboxProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={[styles.root, disabled ? styles.disabled : null, style]}
    >
      <View style={[styles.box, checked ? styles.boxChecked : null]}>
        {checked ? <Ionicons name="checkmark" size={14} color={colors.onPrimary} /> : null}
      </View>
      <Text variant="label" color={disabled ? colors.inkFaint : colors.ink} style={styles.label}>
        {label}
      </Text>
      {count !== undefined ? (
        <Text variant="caption" color={colors.inkMuted}>
          ({count})
        </Text>
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTapSize,
    paddingVertical: spacing.xs,
  },
  disabled: { opacity: 0.5 },
  box: {
    width: 22,
    height: 22,
    borderRadius: radii.sm - 2,
    borderWidth: 1.5,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { backgroundColor: c.primary, borderColor: c.primary },
  label: { flex: 1 },
}));
