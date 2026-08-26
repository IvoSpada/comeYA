import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { MealHistoryEntry } from '@/lib/api/meals';
import { formatCookedDate } from '@/lib/time/greeting';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

export function MealHistoryRow({ entry }: { entry: MealHistoryEntry }) {
  const colors = useColors();
  const styles = useStyles();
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

const useStyles = makeStyles((c) => ({
  root: {
    width: 150,
    backgroundColor: c.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: c.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: c.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { minHeight: 36 },
}));
