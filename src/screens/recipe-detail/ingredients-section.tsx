import { View } from 'react-native';
import type { RecipeIngredient } from '@/lib/recipes/types';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { SectionLabel } from '@/components/branding/section-label';

function formatAmount(ingredient: RecipeIngredient): string {
  return ingredient.amountLabel ? ingredient.amountLabel : `${ingredient.quantity} ${ingredient.unit}`.trim();
}

export function IngredientsSection({ ingredients }: { ingredients: RecipeIngredient[] }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.root}>
      <SectionLabel>Ingredientes</SectionLabel>
      {ingredients.map((ingredient, index) => (
        <View key={`${ingredient.name}-${index}`} style={[styles.row, index === ingredients.length - 1 && styles.lastRow]}>
          <Text variant="body" style={styles.name}>
            {ingredient.name}
          </Text>
          <Text variant="label" color={colors.inkMuted}>
            {formatAmount(ingredient)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { gap: 0 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  lastRow: { borderBottomWidth: 0 },
  name: { flex: 1 },
}));
