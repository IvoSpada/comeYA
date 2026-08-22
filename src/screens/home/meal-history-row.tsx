import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { MealHistoryEntry } from '@/lib/api/meals';
import { formatCookedDate } from '@/lib/time/greeting';
import { colors } from '@/lib/theme/colors';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

export function MealHistoryRow({ entry }: { entry: MealHistoryEntry }) {
  return (
    <View style={styles.root}>
      <View style={styles.iconBadge}>
        <Ionicons name="restaurant-outline" size={16} color={colors.accent} />
      </View>
      <Text variant="label" numberOfLines={2} style={styles.title}>
        {entry.recipeTitle}
      </Text>
      <Text variant="caption" color={colors.inkMuted}>
        {formatCookedDate(entry.eatenAt)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: 150,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { minHeight: 36 },
});
