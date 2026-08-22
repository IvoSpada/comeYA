import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Recipe } from '@/lib/recipes/types';
import { colors } from '@/lib/theme/colors';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { ComplexityBadge, TimeBadge, ToolBadge, CalorieBadge } from '@/components/recipe/recipe-badges';

export function OverviewBadges({ recipe }: { recipe: Recipe }) {
  return (
    <View style={styles.root}>
      <Text variant="title">{recipe.title}</Text>
      {recipe.source === 'user' ? (
        <View style={styles.savedBadge}>
          <Ionicons name="checkmark-circle" size={14} color={colors.accent} />
          <Text variant="caption" color={colors.accent} weight="600">
            Guardada en tu recetario
          </Text>
        </View>
      ) : null}
      <View style={styles.badgeRow}>
        <ComplexityBadge complexity={recipe.complexity} />
        <TimeBadge minutes={recipe.timeMinutes} />
        {recipe.macros ? <CalorieBadge calories={recipe.macros.calories} /> : null}
        {recipe.tools.map((tool) => (
          <ToolBadge key={tool} tool={tool} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  savedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    backgroundColor: colors.accentSoft,
    borderRadius: radii.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.md,
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
