import { useCallback, useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { deleteRecipe } from '@/lib/api/recipes';
import { invalidateCatalog, resetOwnRecipeCount } from '@/hooks/use-catalog';
import { forgetRecipe } from '@/lib/recipes/recipe-cache';
import { reloadFavorites } from '@/lib/favorites/favorites-store';
import { resolveRecipeById } from '@/lib/recipes/resolve';
import { getCachedSummary } from '@/lib/recipes/recipe-cache';
import { fetchEatenToday, recordMealEaten } from '@/lib/api/meals';
import { useFavorites } from '@/lib/favorites/favorites-store';
import { useToast } from '@/lib/ui/toast-context';
import type { Recipe } from '@/lib/recipes/types';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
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
import { BodySkeleton } from './body-skeleton';

/** Clears the fixed CookedActionBar so the toast doesn't sit on top of it. */
const TOAST_OFFSET_ABOVE_CTA = 84;

export function RecipeDetail({ id }: { id?: string }) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { isFavorite, isPending, toggle } = useFavorites();

  const [resolving, setResolving] = useState<boolean>(() => Boolean(id));
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<Recipe | undefined>(undefined);
  const [resolveToken, setResolveToken] = useState(0);

  /**
   * Lo que la lista ya sabía de esta receta: foto, título, complejidad y
   * tiempo. Permite pintar la cabecera en el mismo frame en que se abre la
   * pantalla, mientras el cuerpo (pasos e ingredientes, ~3 KB) llega por red.
   *
   * Vacío en un deep link o después de recargar la app: ahí se cae al spinner
   * de siempre.
   */
  const cachedSummary = useMemo(() => (id ? getCachedSummary(id) : undefined), [id]);

  /** Lo que se dibuja arriba: el cuerpo completo si ya llegó, si no el summary. */
  const shown = recipe ?? cachedSummary;

  const [marking, setMarking] = useState(false);
  const [deleting, setDeleting] = useState(false);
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

  /**
   * Borrar una receta propia. Pide confirmación porque no hay undo: el DELETE
   * en Postgres es definitivo y la receta vino de un video que quizá ya no esté.
   */
  const handleDelete = useCallback(() => {
    if (!recipe) return;
    Alert.alert(
      'Borrar esta receta',
      `"${recipe.title}" se va a borrar para siempre. Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteRecipe(recipe.id);
              // El orden importa: primero se sale de la pantalla, porque al
              // invalidar el catálogo esta vista intentaría resolver una receta
              // que ya no existe y mostraría el "no encontrada" un instante.
              router.back();
              forgetRecipe(recipe.id);
              invalidateCatalog();
              resetOwnRecipeCount();
              // Pudo estar en favoritas: la FK ya la borró del lado del server
              // (ON DELETE CASCADE), pero la store local no se enteró.
              void reloadFavorites();
              showToast({ message: 'Receta borrada', icon: 'trash-outline', duration: 1800 });
            } catch (error) {
              setDeleting(false);
              Alert.alert(
                'No pudimos borrarla',
                error instanceof Error ? error.message : 'Intentá de nuevo en un momento.'
              );
            }
          },
        },
      ]
    );
  }, [recipe, showToast]);

  // Los tres estados de abajo sólo tapan la pantalla cuando NO hay nada que
  // mostrar. Si la lista dejó un summary en caché, se entra derecho a la
  // receta y el cuerpo se completa solo.
  if (resolving && !shown) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color={colors.primary} />
        <BackButton insets={insets} />
      </View>
    );
  }

  if (resolveError && !shown) {
    return (
      <View style={[styles.centerState, styles.centerStatePadded]}>
        <EmptyState icon="cloud-offline-outline" title="No pudimos cargar la receta" description={resolveError}>
          <Button label="Reintentar" onPress={handleRetryResolve} />
        </EmptyState>
        <BackButton insets={insets} />
      </View>
    );
  }

  if (!shown) {
    return <RecipeNotFound />;
  }

  // Las acciones necesitan la receta completa (favoritos guarda el objeto
  // entero, y marcar cocinado usa el título real), así que quedan
  // deshabilitadas el instante que tarda el cuerpo en llegar.
  const bodyReady = Boolean(recipe);

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Hero recipe={shown} />
        <View style={styles.body}>
          <OverviewBadges recipe={shown} />
          {recipe ? (
            <>
              {recipe.macros ? <NutritionGrid macros={recipe.macros} /> : null}
              <IngredientsSection ingredients={recipe.ingredients} />
              <StepsSection steps={recipe.steps} />
            </>
          ) : resolveError ? (
            <EmptyState icon="cloud-offline-outline" title="No pudimos cargar los pasos" description={resolveError}>
              <Button label="Reintentar" onPress={handleRetryResolve} />
            </EmptyState>
          ) : (
            <BodySkeleton />
          )}
        </View>
      </ScrollView>

      <BackButton insets={insets} />
      {/* Sólo en las propias: el catálogo no se puede borrar, y el backend lo
          rechaza igual (`source <> 'catalog'`), pero ofrecer el botón y que
          falle sería una promesa rota. */}
      {shown.source === 'user' ? (
        <Pressable
          onPress={handleDelete}
          disabled={!bodyReady || deleting}
          accessibilityRole="button"
          accessibilityLabel="Borrar esta receta"
          accessibilityState={{ disabled: !bodyReady || deleting }}
          style={[styles.deleteButton, { top: insets.top + spacing.md }]}
        >
          <Ionicons name="trash-outline" size={20} color={colors.onPrimary} />
        </Pressable>
      ) : null}
      <Pressable
        onPress={handleToggleFavorite}
        disabled={!bodyReady || isPending(shown.id)}
        accessibilityRole="button"
        accessibilityLabel={isFavorite(shown.id) ? 'Quitar de favoritas' : 'Guardar en favoritas'}
        accessibilityState={{ selected: isFavorite(shown.id), disabled: !bodyReady || isPending(shown.id) }}
        style={[styles.favoriteButton, { top: insets.top + spacing.md }]}
      >
        <Ionicons
          name={isFavorite(shown.id) ? 'heart' : 'heart-outline'}
          size={22}
          color={isFavorite(shown.id) ? colors.primary : colors.onPrimary}
        />
      </Pressable>

      <CookedActionBar
        onPress={handleMarkCooked}
        loading={marking || !bodyReady}
        eatenToday={timesToday > 0}
        timesToday={timesToday}
      />
    </View>
  );
}

function BackButton({ insets }: { insets: { top: number } }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={() => router.back()}
      accessibilityRole="button"
      accessibilityLabel="Volver"
      style={[styles.backButton, { top: insets.top + spacing.md }]}
    >
      <Ionicons name="chevron-back" size={22} color={colors.onPrimary} />
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.background },
  scrollContent: { paddingBottom: spacing['3xl'] },
  body: { padding: spacing.xl, gap: spacing['2xl'] },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.background },
  centerStatePadded: { padding: spacing.xl },
  backButton: {
    position: 'absolute',
    left: spacing.md,
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: c.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Corrido a la izquierda del de favoritos (40 de ancho + un aire de md).
  deleteButton: {
    position: 'absolute',
    right: spacing.md + 40 + spacing.sm,
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: c.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favoriteButton: {
    position: 'absolute',
    right: spacing.md,
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: c.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
