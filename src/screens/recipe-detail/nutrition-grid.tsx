import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { RecipeMacros } from '@/lib/recipes/types';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { SectionLabel } from '@/components/branding/section-label';

const ITEMS: { key: keyof RecipeMacros; label: string; unit: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'calories', label: 'Calorías', unit: 'kcal', icon: 'flame-outline' },
  { key: 'protein', label: 'Proteínas', unit: 'g', icon: 'barbell-outline' },
  { key: 'carbs', label: 'Carbohidratos', unit: 'g', icon: 'nutrition-outline' },
  { key: 'fat', label: 'Grasas', unit: 'g', icon: 'water-outline' },
];

/** Only rendered when the recipe has macros — never shown as zeros/blank boxes. */
export function NutritionGrid({ macros }: { macros: RecipeMacros }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.root}>
      <SectionLabel>Información nutricional (receta completa)</SectionLabel>
      <View style={styles.grid}>
        {ITEMS.map((item) => (
          <View key={item.key} style={styles.cell}>
            <Ionicons name={item.icon} size={18} color={colors.primary} />
            <Text variant="title">{macros[item.key]}</Text>
            <Text variant="caption" color={colors.inkMuted}>
              {item.unit} · {item.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  cell: {
    flexBasis: '46%',
    flexGrow: 1,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.xs,
  },
}));
