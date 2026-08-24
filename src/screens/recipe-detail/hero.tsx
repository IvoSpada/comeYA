import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import type { RecipeSummary } from '@/lib/recipes/types';
import { colors } from '@/lib/theme/colors';
import { RecipeCover } from '@/components/recipe/recipe-cover';

/**
 * Scrolls with the rest of the content — the back button is rendered
 * separately, fixed over the whole screen.
 *
 * Takes a `RecipeSummary` so it can paint from what the list already had,
 * before the recipe body has arrived.
 */
export function Hero({ recipe }: { recipe: RecipeSummary }) {
  // Mismo motivo que en la card: la foto es un hotlink y puede fallar.
  const [failed, setFailed] = useState(false);
  const imageUri = failed ? null : recipe.imageUrl;

  return (
    <View style={styles.root}>
      {/* Igual que en la card: la portada generada abajo, la foto encima. Es
          la misma portada que mostraba la grilla, así el color y el ícono no
          cambian al abrir la receta. */}
      <RecipeCover recipe={recipe} size="lg" showCaption={!imageUri} />
      {imageUri ? (
        <Image
          source={{ uri: imageUri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          onError={() => setFailed(true)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { height: 260, backgroundColor: colors.surfaceMuted },
});
