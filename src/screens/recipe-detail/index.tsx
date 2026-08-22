import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { resolveRecipeById } from '@/lib/recipes/resolve';
import { recordMealEaten } from '@/lib/api/meals';
import type { Recipe } from '@/lib/recipes/types';
import { colors } from '@/lib/theme/colors';
import { radii, spacing } from '@/lib/theme/tokens';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Toast } from '@/components/ui/toast';
import { Hero } from './hero';
import { OverviewBadges } from './overview-badges';
import { NutritionGrid } from './nutrition-grid';
import { IngredientsSection } from './ingredients-section';
import { StepsSection } from './steps-section';
import { CookedActionBar } from './cooked-action-bar';
import { RecipeNotFound } from './not-found';

const TOAST_DURATION_MS = 2200;

export function RecipeDetail({ id }: { id?: string }) {
  const insets = useSafeAreaInsets();

  const [resolving, setResolving] = useState<boolean>(() => Boolean(id));
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<Recipe | undefined>(undefined);
  const [resolveToken, setResolveToken] = useState(0);

  const [marking, setMarking] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const handleRetryResolve = () => {
    setResolving(true);
    setResolveError(null);
    setResolveToken((n) => n + 1);
  };

  const handleMarkCooked = async () => {
    if (!recipe) return;
    setMarking(true);
    try {
      await recordMealEaten(recipe.id, recipe.title);
      setToastVisible(true);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToastVisible(false), TOAST_DURATION_MS);
    } catch (error) {
      Alert.alert('No pudimos guardarlo', error instanceof Error ? error.message : 'Intentá de nuevo en un momento.');
    } finally {
      setMarking(false);
    }
  };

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

      <CookedActionBar onPress={handleMarkCooked} loading={marking} />
      <Toast visible={toastVisible} message="¡Buen provecho! Lo anotamos como cocinado hoy." />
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
});
