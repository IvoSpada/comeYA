import { Pressable, StyleSheet } from 'react-native';
import { colors } from '@/lib/theme/colors';
import { radii, spacing, minTapSize } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

interface FilterChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}

/**
 * Generic selectable pill. No filtering logic of its own — screens decide
 * what selection means (Home's chips are preferences that narrow the
 * recommendation pool; Recetas' are live grid filters).
 */
export function FilterChip({ label, selected, onPress }: FilterChipProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.root, selected ? styles.selected : styles.unselected]}
    >
      <Text variant="label" color={selected ? colors.white : colors.ink}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    minHeight: minTapSize - 8,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  unselected: { backgroundColor: colors.surface, borderColor: colors.border },
});
