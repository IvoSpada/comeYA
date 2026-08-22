import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import type { Recipe } from '@/lib/recipes/types';
import { colors } from '@/lib/theme/colors';
import { radii, spacing, shadow } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { ComplexityBadge, TimeBadge } from './recipe-badges';

interface RecipeCardProps {
  recipe: Recipe;
  /** 'grid' for catalog listings; 'featured' for Home's single highlighted result. */
  variant?: 'grid' | 'featured';
  onPress?: () => void;
}

export function RecipeCard({ recipe, variant = 'grid', onPress }: RecipeCardProps) {
  const isFeatured = variant === 'featured';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={recipe.title}
      style={({ pressed }) => [styles.root, isFeatured && styles.rootFeatured, { opacity: pressed ? 0.9 : 1 }]}
    >
      <View style={[styles.imageWrap, isFeatured ? styles.imageFeatured : styles.imageGrid]}>
        {recipe.imageUrl ? (
          <Image source={{ uri: recipe.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
        ) : (
          <View style={styles.placeholder}>
            <Ionicons name={recipe.source === 'user' ? 'videocam-outline' : 'restaurant-outline'} size={isFeatured ? 30 : 22} color={colors.inkFaint} />
            {isFeatured ? (
              <Text variant="caption" color={colors.inkFaint} style={styles.placeholderCaption}>
                {recipe.source === 'user' ? 'Importada desde un video' : 'Sin foto todavía'}
              </Text>
            ) : null}
          </View>
        )}
        {recipe.source === 'user' ? (
          <View style={styles.sourceBadge}>
            <Ionicons name="sparkles" size={12} color={colors.white} />
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <Text variant={isFeatured ? 'subtitle' : 'label'} numberOfLines={2} style={styles.title}>
          {recipe.title}
        </Text>
        <View style={styles.badgeRow}>
          <ComplexityBadge complexity={recipe.complexity} size="sm" />
          <TimeBadge minutes={recipe.timeMinutes} size="sm" />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  rootFeatured: {
    ...shadow.card,
    borderWidth: 0,
  },
  imageWrap: { backgroundColor: colors.surfaceMuted },
  imageGrid: { aspectRatio: 1 },
  imageFeatured: { aspectRatio: 16 / 10 },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  placeholderCaption: { marginTop: spacing.xs },
  sourceBadge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: spacing.md, gap: spacing.sm },
  title: { minHeight: 20 },
  badgeRow: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
});
