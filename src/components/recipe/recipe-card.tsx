import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import type { RecipeSummary } from '@/lib/recipes/types';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing, shadow } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { ComplexityBadge, PILL_SM_HEIGHT, TimeBadge } from './recipe-badges';
import { RecipeCover } from './recipe-cover';

/** `typography.label.lineHeight` — el título de la grilla ocupa exactamente dos líneas. */
const TITLE_LINE_HEIGHT = 18;

/**
 * Alto del cuerpo de una card de grilla, sin la imagen. Constante porque todo
 * adentro tiene alto fijo: padding + título de dos líneas + gap + badges.
 *
 * La grilla del catálogo lo suma al ancho de la celda (la imagen es
 * `aspectRatio: 1`) para darle `getItemLayout` a la FlatList y ahorrarse medir
 * cada una de las 12.675 filas.
 */
export const GRID_CARD_BODY_HEIGHT = spacing.md * 2 + TITLE_LINE_HEIGHT * 2 + spacing.sm + PILL_SM_HEIGHT;

interface RecipeCardProps {
  /** `RecipeSummary`, not `Recipe`: a card never draws steps or ingredients. */
  recipe: RecipeSummary;
  /** 'grid' for catalog listings; 'featured' for Home's single highlighted result. */
  variant?: 'grid' | 'featured';
  onPress?: () => void;
}

function RecipeCardComponent({ recipe, variant = 'grid', onPress }: RecipeCardProps) {
  const colors = useColors();
  const styles = useStyles();
  const isFeatured = variant === 'featured';

  /**
   * Las fotos del catálogo son hotlinks al CDN del sitio de origen: si alguna
   * se cae o cambia de URL, la celda quedaría en gris. Guardando el id que
   * falló (y no un booleano) la marca se limpia sola cuando la FlatList
   * recicla la celda para otra receta.
   */
  const [failedId, setFailedId] = useState<string | null>(null);
  const imageUri = failedId === recipe.id ? null : recipe.imageUrl;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={recipe.title}
      style={({ pressed }) => [styles.root, isFeatured && styles.rootFeatured, { opacity: pressed ? 0.9 : 1 }]}
    >
      <View style={[styles.imageWrap, isFeatured ? styles.imageFeatured : styles.imageGrid]}>
        {/* La portada generada va SIEMPRE de fondo y la foto entra encima con
            un fade. Así no se ve el rectángulo gris mientras baja la imagen, y
            si el hotlink al CDN se cae, abajo ya está la portada — sin huecos
            y sin un segundo estado que mantener. Ver recipe-cover.tsx. */}
        <RecipeCover recipe={recipe} size={isFeatured ? 'lg' : 'sm'} showCaption={isFeatured && !imageUri} />
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={150}
            // Sin esto, una celda reciclada por la FlatList muestra por un
            // instante la foto de la receta anterior antes de cargar la suya.
            recyclingKey={recipe.id}
            cachePolicy="memory-disk"
            onError={() => setFailedId(recipe.id)}
          />
        ) : null}
        {recipe.source === 'user' ? (
          <View style={styles.sourceBadge}>
            <Ionicons name="sparkles" size={12} color={colors.onPrimary} />
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <Text
          variant={isFeatured ? 'subtitle' : 'label'}
          numberOfLines={2}
          style={isFeatured ? styles.titleFeatured : styles.title}
        >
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

/**
 * Memoizada porque la grilla del catálogo monta más de cien celdas: sin esto,
 * cada tecla en el buscador (que vive en el header de la misma FlatList)
 * repintaba todas las cards, sus imágenes y sus badges.
 */
export const RecipeCard = memo(RecipeCardComponent);

const useStyles = makeStyles((c) => ({
  root: {
    flex: 1,
    backgroundColor: c.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: c.border,
    overflow: 'hidden',
  },
  rootFeatured: {
    ...shadow.card,
    borderWidth: 0,
  },
  imageWrap: { backgroundColor: c.surfaceMuted },
  imageGrid: { aspectRatio: 1 },
  imageFeatured: { aspectRatio: 16 / 10 },
  sourceBadge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    backgroundColor: c.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: spacing.md, gap: spacing.sm },
  // Alto fijo de dos líneas (label: lineHeight 18). Así todas las cards de la
  // grilla miden igual: la grilla queda alineada y la lista puede calcular la
  // altura de cada fila sin medirla — ver GRID_CARD_BODY_HEIGHT.
  title: { height: TITLE_LINE_HEIGHT * 2 },
  titleFeatured: { minHeight: 20 },
  // Sin flexWrap: los badges se encogen antes que saltar a una segunda línea.
  badgeRow: { flexDirection: 'row', gap: spacing.xs, height: PILL_SM_HEIGHT, alignItems: 'center' },
}));
