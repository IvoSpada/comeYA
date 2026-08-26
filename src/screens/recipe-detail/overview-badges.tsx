import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Recipe, RecipeSummary } from '@/lib/recipes/types';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { ComplexityBadge, TimeBadge, ToolBadge, CalorieBadge } from '@/components/recipe/recipe-badges';

/**
 * `tools` y `macros` sólo vienen con el cuerpo completo: mientras llega, esto
 * dibuja el título y los badges que la lista ya tenía, y los otros dos badges
 * aparecen después en vez de retener toda la cabecera.
 */
type OverviewRecipe = RecipeSummary & Partial<Pick<Recipe, 'tools' | 'macros'>>;

export function OverviewBadges({ recipe }: { recipe: OverviewRecipe }) {
  const colors = useColors();
  const styles = useStyles();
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
        {(recipe.tools ?? []).map((tool) => (
          <ToolBadge key={tool} tool={tool} />
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { gap: spacing.md },
  savedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    backgroundColor: c.accentSoft,
    borderRadius: radii.pill,
    paddingVertical: 4,
    paddingHorizontal: spacing.md,
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
}));
