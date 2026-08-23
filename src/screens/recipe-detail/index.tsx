import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { resolveRecipeById } from '@/lib/recipes/resolve';
import { fetchEatenToday, recordMealEaten } from '@/lib/api/meals';
import { useFavorites } from '@/lib/favorites/favorites-store';
import { useToast } from '@/lib/ui/toast-context';
import type { Recipe } from '@/lib/recipes/types';
import { colors } from '@/lib/theme/colors';
import { radii, spacing } from '@/lib/theme/tokens';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Hero } from './hero';
import { OverviewBadges } from './overview-badges';
import { NutritionGrid } from './nutrition-grid';
import { IngredientsSection } from './ingredients-section';
import { StepsSection } from './steps-section';
import { CookedActionBar } from './cooked-action-bar';
import { RecipeNotFound } from './not-found';

/** Clears the fixed CookedActionBar so the toast doesn't sit on top of it. */
const TOAST_OFFSET_ABOVE_CTA = 84;

export function RecipeDetail({ id }: { id?: string }) {
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { isFavorite, isPending, toggle } = useFavorites();

  const [resolving, setResolving] = useState<boolean>(() => Boolean(id));
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<Recipe | undefined>(undefined);
  const [resolveToken, setResolveToken] = useState(0);

  const [marking, setMarking] = useState(false);
  const [timesToday, setTimesToday] = useState(0);

  useEffect(() => {
    if (!id) return; // nothing to resolve — `resolving` already started false, falls through to not-found below
    let active = true;
    resolveRecipeById(id)
      .then((found) => {
        if (active) setRecipe(found);
      })
      .catch((err) => {
        if (active) setResolveError(err instanceof Error ? err.message : 'No pudimos cargar la receta.');
      })
      .finally(() => {
        if (active) setResolving(false);
      });
    return () => {
      active = false;
    };
  }, [id, resolveToken]);

  // "¿Ya comiste esto hoy?" — non-blocking: if it fails the CTA just shows its
  // default state instead of breaking the screen.
  useEffect(() => {
    if (!id) return;
    let active = true;
    fetchEatenToday(id)
      .then(({ times }) => {
        if (active) setTimesToday(times);
      })
      .catch(() => {
        /* sin dato: la barra queda en su estado normal */
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleRetryResolve = () => {
    setResolving(true);
    setResolveError(null);
    setResolveToken((n) => n + 1);
  };

  const handleMarkCooked = async () => {
    if (!recipe) return;
    const repeating = timesToday > 0;
    setMarking(true);
    try {
      await recordMealEaten(recipe.id, recipe.title);
      setTimesToday((n) => n + 1);
      showToast({
        message: repeating ? '¡De nuevo! Van dos hoy.' : '¡Buen provecho! Lo anotamos como cocinado hoy.',
        bottomOffset: TOAST_OFFSET_ABOVE_CTA,
      });
    } catch (error) {
      Alert.alert('No pudimos guardarlo', error instanceof Error ? error.message : 'Intentá de nuevo en un momento.');
    } finally {
      setMarking(false);
    }
  };

  const handleToggleFavorite = useCallback(async () => {
    if (!recipe) return;
    try {
      const nowFavorite = await toggle(recipe);
      showToast({
        message: nowFavorite ? 'Agregada a favoritas' : 'Quitada de favoritas',
        icon: nowFavorite ? 'heart' : 'heart-dislike-outline',
        bottomOffset: TOAST_OFFSET_ABOVE_CTA,
        duration: 1800,
      });
    } catch (error) {
      showToast({
        message: error instanceof Error ? error.message : 'No pudimos actualizar favoritos.',
        icon: 'alert-circle',
        bottomOffset: TOAST_OFFSET_ABOVE_CTA,
      });
    }
  }, [recipe, toggle, showToast]);

  if (resolving) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color={colors.primary} />
        <BackButton insets={insets} />
      </View>
    );
  }

  if (resolveError) {
    return (
      <View style={[styles.centerState, styles.centerStatePadded]}>
        <EmptyState icon="cloud-offline-outline" title="No pudimos cargar la receta" description={resolveError}>
          <Button label="Reintentar" onPress={handleRetryResolve} />
        </EmptyState>
        <BackButton insets={insets} />
      </View>
    );
  }

  if (!recipe) {
    return <RecipeNotFound />;
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Hero recipe={recipe} />
        <View style={styles.body}>
          <OverviewBadges recipe={recipe} />
          {recipe.macros ? <NutritionGrid macros={recipe.macros} /> : null}
          <IngredientsSection ingredients={recipe.ingredients} />
          <StepsSection steps={recipe.steps} />
        </View>
      </ScrollView>

      <BackButton insets={insets} />
      <Pressable
        onPress={handleToggleFavorite}
        disabled={isPending(recipe.id)}
        accessibilityRole="button"
        accessibilityLabel={isFavorite(recipe.id) ? 'Quitar de favoritas' : 'Guardar en favoritas'}
        accessibilityState={{ selected: isFavorite(recipe.id), disabled: isPending(recipe.id) }}
        style={[styles.favoriteButton, { top: insets.top + spacing.md }]}
      >
        <Ionicons
          name={isFavorite(recipe.id) ? 'heart' : 'heart-outline'}
          size={22}
          color={isFavorite(recipe.id) ? colors.primary : colors.white}
        />
      </Pressable>

      <CookedActionBar
        onPress={handleMarkCooked}
        loading={marking}
        eatenToday={timesToday > 0}
        timesToday={timesToday}
      />
    </View>
  );
}

function BackButton({ insets }: { insets: { top: number } }) {
  return (
    <Pressable
      onPress={() => router.back()}
      accessibilityRole="button"
      accessibilityLabel="Volver"
      style={[styles.backButton, { top: insets.top + spacing.md }]}
    >
      <Ionicons name="chevron-back" size={22} color={colors.white} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingBottom: spacing['3xl'] },
  body: { padding: spacing.xl, gap: spacing['2xl'] },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  centerStatePadded: { padding: spacing.xl },
  backButton: {
    position: 'absolute',
    left: spacing.md,
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favoriteButton: {
    position: 'absolute',
    right: spacing.md,
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
