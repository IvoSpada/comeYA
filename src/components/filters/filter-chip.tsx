import { Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing, minTapSize } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

interface FilterChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Ionicon opcional a la derecha, p.ej. el chevron del chip que abre un sheet. */
  icon?: keyof typeof Ionicons.glyphMap;
  accessibilityLabel?: string;
}

/**
 * Generic selectable pill. No filtering logic of its own — screens decide
 * what selection means (Home's chips are preferences that narrow the
 * recommendation pool; Recetas' are live grid filters).
 */
export function FilterChip({ label, selected, onPress, icon, accessibilityLabel }: FilterChipProps) {
  const colors = useColors();
  const styles = useStyles();
  const foreground = selected ? colors.onPrimary : colors.ink;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={[styles.root, selected ? styles.selected : styles.unselected]}
    >
      <Text variant="label" color={foreground}>
        {label}
      </Text>
      {icon ? <Ionicons name={icon} size={14} color={foreground} /> : null}
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: minTapSize - 8,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    borderWidth: 1,
  },
  selected: { backgroundColor: c.primary, borderColor: c.primary },
  unselected: { backgroundColor: c.surface, borderColor: c.border },
}));
