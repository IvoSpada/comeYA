import { useCallback, useMemo, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/auth-context';
import { getGreeting } from '@/lib/time/greeting';
import { fetchMealHistory, type MealHistoryEntry } from '@/lib/api/meals';
import { pickByComplexityStep, pickByTagOverlap, pickRecommendation } from '@/lib/recipes/recommend';
import { useCatalog } from '@/hooks/use-catalog';
import { filterCatalog, type MealCourse, type TimeBand } from '@/lib/recipes/filters';
import type { Recipe, RecipeComplexity } from '@/lib/recipes/types';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LoadingState } from '@/components/ui/loading-state';
import { SectionLabel } from '@/components/branding/section-label';
import { FilterChip } from '@/components/filters/filter-chip';
import { IngredientsFilterModal } from '@/components/filters/ingredients-filter-modal';
import { RecipeCard } from '@/components/recipe/recipe-card';
import { colors } from '@/lib/theme/colors';
import { minTapSize, spacing } from '@/lib/theme/tokens';
import { RefineActionTile } from './refine-action-tile';
import { MealHistoryRow } from './meal-history-row';

const RECOMMENDATION_DELAY_MS = 1400;
const RECOMMENDATION_LOADING_MESSAGES = [
  'Mirando qué tenés ganas de comer…',
  'Cruzando tus filtros con la carta…',
  'Ya casi elegimos algo rico…',
];

const COMPLEXITY_OPTIONS: { value: RecipeComplexity; label: string }[] = [
  { value: 'simple', label: 'Simple' },
  { value: 'medio', label: 'Medio' },
  { value: 'complejo', label: 'Complejo' },
];

const TIME_OPTIONS: { value: TimeBand; label: string }[] = [
  { value: '15', label: '15 min' },
  { value: '30', label: '30 min' },
  { value: '60plus', label: '60 min+' },
];

export function Home() {
  const { user } = useAuth();
  const firstName = user?.name?.trim().split(' ')[0] || 'che';

  const { recipes: catalog, loading: catalogLoading, error: catalogError, reload: reloadCatalog } = useCatalog();

  const [selectedComplexity, setSelectedComplexity] = useState<RecipeComplexity | null>(null);
  const [selectedTime, setSelectedTime] = useState<TimeBand | null>(null);
  const [selectedIngredients, setSelectedIngredients] = useState<string[]>([]);
  const [ingredientsModalVisible, setIngredientsModalVisible] = useState(false);

  const [mode, setMode] = useState<MealCourse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [recommendedRecipe, setRecommendedRecipe] = useState<Recipe | null>(null);
  const [onlyMine, setOnlyMine] = useState(false);

  /** How many of the fetched recipes are the user's own imports (source === 'user') — drives the toggle's count and its disabled/empty state. */
  const myRecipes = useMemo(() => catalog.filter((recipe) => recipe.source === 'user'), [catalog]);

  /** The pool everything below draws from: the full catalog, or narrowed to just the user's own imports when the toggle is on. */
  const sourcePool = onlyMine ? myRecipes : catalog;

  /**
   * The real candidate pools, one per course, with EVERY active filter applied
   * (complexity, time, ingredients). These drive both the recommendation and
   * whether each button is enabled, so a button is never tappable when it has
   * nothing to offer.
   */
  const activeFilters = useMemo(
    () => ({ complexity: selectedComplexity, time: selectedTime, ingredients: selectedIngredients }),
    [selectedComplexity, selectedTime, selectedIngredients]
  );
  const comidaPool = useMemo(
    () => filterCatalog(sourcePool, { ...activeFilters, course: 'comida' }),
    [sourcePool, activeFilters]
  );
  const postrePool = useMemo(
    () => filterCatalog(sourcePool, { ...activeFilters, course: 'postre' }),
    [sourcePool, activeFilters]
  );

  /** Refine actions stay inside the pool the current recommendation came from. */
  const coursePool = mode === 'postre' ? postrePool : mode === 'comida' ? comidaPool : sourcePool;

  const [mealHistory, setMealHistory] = useState<MealHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setHistoryLoading(true);
      fetchMealHistory()
        .then((events) => {
          if (active) setMealHistory(events);
        })
        .catch(() => {
          // non-blocking — the history strip just stays empty if this fails
        })
        .finally(() => {
          if (active) setHistoryLoading(false);
        });
      return () => {
        active = false;
      };
    }, [])
  );

  const toggleComplexity = (value: RecipeComplexity) => {
    setSelectedComplexity((current) => (current === value ? null : value));
  };

  const toggleTime = (value: TimeBand) => {
    setSelectedTime((current) => (current === value ? null : value));
  };

  const toggleIngredient = (ingredient: string) => {
    setSelectedIngredients((current) =>
      current.includes(ingredient) ? current.filter((item) => item !== ingredient) : [...current, ingredient]
    );
  };

  /** Also clears the current recommendation — it may not belong to the pool the toggle just switched to. */
  const handleToggleOnlyMine = () => {
    setOnlyMine((value) => !value);
    setRecommendedRecipe(null);
    setMode(null);
  };

  const canRecommend = !catalogLoading && !catalogError && sourcePool.length > 0;

  /**
   * pickRecommendation throws on an empty pool, so each button is enabled only
   * when its own course actually has candidates left after every filter. That
   * way "solo mías" or a strict ingredient combination disables the button and
   * explains itself, instead of the CTA throwing on tap.
   */
  const poolForCourse = (course: MealCourse) => (course === 'comida' ? comidaPool : postrePool);
  const canRecommendCourse = (course: MealCourse) => canRecommend && poolForCourse(course).length > 0;

  const handleRequestRecommendation = (requestedMode: MealCourse) => {
    if (!canRecommendCourse(requestedMode) || isLoading) return;
    const pool = poolForCourse(requestedMode);
    setMode(requestedMode);
    setIsLoading(true);
    setRecommendedRecipe(null);
    setTimeout(() => {
      setRecommendedRecipe(pickRecommendation(pool));
      setIsLoading(false);
    }, RECOMMENDATION_DELAY_MS);
  };

  const handleRefine = (action: 'parecido' | 'diferente' | 'simple' | 'elaborado') => {
    if (!recommendedRecipe || coursePool.length === 0) return;
    const next =
      action === 'parecido'
        ? pickByTagOverlap(recommendedRecipe, true, coursePool)
        : action === 'diferente'
          ? pickByTagOverlap(recommendedRecipe, false, coursePool)
          : action === 'simple'
            ? pickByComplexityStep(recommendedRecipe, 'down', coursePool)
            : pickByComplexityStep(recommendedRecipe, 'up', coursePool);
    setRecommendedRecipe(next);
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text variant="display">
          {getGreeting()}, {firstName}
        </Text>

        <View style={styles.section}>
          <SectionLabel>Complejidad</SectionLabel>
          <View style={styles.chipRow}>
            {COMPLEXITY_OPTIONS.map((option) => (
              <FilterChip
                key={option.value}
                label={option.label}
                selected={selectedComplexity === option.value}
                onPress={() => toggleComplexity(option.value)}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <SectionLabel>Tiempo disponible</SectionLabel>
          <View style={styles.chipRow}>
            {TIME_OPTIONS.map((option) => (
              <FilterChip
                key={option.value}
                label={option.label}
                selected={selectedTime === option.value}
                onPress={() => toggleTime(option.value)}
              />
            ))}
          </View>
        </View>

        <Button
          variant="ghost"
          size="md"
          icon="options-outline"
          label={selectedIngredients.length > 0 ? `Más filtros (${selectedIngredients.length} ingredientes)` : 'Más filtros'}
          onPress={() => setIngredientsModalVisible(true)}
          fullWidth
        />

        {catalogError ? (
          <View style={styles.catalogError}>
            <Ionicons name="cloud-offline-outline" size={18} color={colors.danger} />
            <Text variant="caption" color={colors.danger} style={styles.catalogErrorText}>
              No pudimos cargar las recetas. {catalogError}
            </Text>
            <Button label="Reintentar" variant="ghost" size="md" onPress={reloadCatalog} />
          </View>
        ) : null}

        <Pressable
          onPress={handleToggleOnlyMine}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: onlyMine, disabled: myRecipes.length === 0 }}
          accessibilityLabel="Mostrar solo las recetas que subí de reels o TikTok"
          disabled={myRecipes.length === 0}
          style={[styles.onlyMineRow, myRecipes.length === 0 ? styles.onlyMineRowDisabled : null]}
        >
          <Ionicons
            name={onlyMine ? 'checkbox' : 'square-outline'}
            size={22}
            color={myRecipes.length === 0 ? colors.inkFaint : onlyMine ? colors.primary : colors.inkMuted}
          />
          <Text
            variant="label"
            color={myRecipes.length === 0 ? colors.inkFaint : colors.ink}
            style={styles.onlyMineLabel}
          >
            Solo lo que yo subí (reels/TikTok)
          </Text>
          <Text variant="caption" color={colors.inkMuted}>
            ({myRecipes.length})
          </Text>
        </Pressable>

        <View style={styles.ctaWrap}>
          <View style={styles.ctaRow}>
            <View style={styles.ctaButton}>
              <Button
                label="Comida"
                onPress={() => handleRequestRecommendation('comida')}
                loading={isLoading && mode === 'comida'}
                disabled={!canRecommendCourse('comida') || isLoading}
                size="lg"
                fullWidth
                icon="restaurant-outline"
              />
            </View>
            <View style={styles.ctaButton}>
              <Button
                label="Postre"
                onPress={() => handleRequestRecommendation('postre')}
                loading={isLoading && mode === 'postre'}
                disabled={!canRecommendCourse('postre') || isLoading}
                size="lg"
                fullWidth
                icon="ice-cream-outline"
              />
            </View>
          </View>
          {catalogLoading ? (
            <Text variant="caption" color={colors.inkMuted} style={styles.ctaHint}>
              Cargando recetas…
            </Text>
          ) : onlyMine && sourcePool.length === 0 ? (
            <Text variant="caption" color={colors.inkMuted} style={styles.ctaHint}>
              Todavía no subiste ninguna receta. Importá una desde &ldquo;Agregar receta desde video&rdquo; en Recetas.
            </Text>
          ) : comidaPool.length === 0 && postrePool.length === 0 ? (
            <Text variant="caption" color={colors.inkMuted} style={styles.ctaHint}>
              Con esos filtros no nos queda ninguna receta. Probá sacando alguno.
            </Text>
          ) : comidaPool.length === 0 ? (
            <Text variant="caption" color={colors.inkMuted} style={styles.ctaHint}>
              Con esos filtros no hay comidas — probá con postre o sacá algún filtro.
            </Text>
          ) : postrePool.length === 0 ? (
            <Text variant="caption" color={colors.inkMuted} style={styles.ctaHint}>
              Con esos filtros no hay postres — probá con comida o sacá algún filtro.
            </Text>
          ) : null}
        </View>

        <View style={styles.resultArea}>
          {isLoading ? (
            <LoadingState messages={RECOMMENDATION_LOADING_MESSAGES} />
          ) : recommendedRecipe ? (
            <View style={styles.recommendation}>
              <RecipeCard recipe={recommendedRecipe} variant="featured" onPress={() => router.push(`/recipe/${recommendedRecipe.id}`)} />
              <Button label="Ver receta completa" variant="secondary" fullWidth onPress={() => router.push(`/recipe/${recommendedRecipe.id}`)} />
              <View style={styles.refineGrid}>
                <RefineActionTile icon="shuffle-outline" label="Algo parecido" onPress={() => handleRefine('parecido')} />
                <RefineActionTile icon="shuffle" label="Algo diferente" onPress={() => handleRefine('diferente')} />
                <RefineActionTile icon="arrow-down-circle-outline" label="Más simple" onPress={() => handleRefine('simple')} />
                <RefineActionTile icon="arrow-up-circle-outline" label="Más elaborado" onPress={() => handleRefine('elaborado')} />
              </View>
            </View>
          ) : (
            <EmptyState
              icon="restaurant-outline"
              title="Elegí tus filtros y tocá Comida o Postre"
              description="Ajustá lo que quieras (o dejalo así) y te sugerimos algo rico para cocinar."
            />
          )}
        </View>

        <View style={styles.section}>
          <SectionLabel>Tus últimas comidas</SectionLabel>
          {!historyLoading && mealHistory.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.historyRow}>
              {mealHistory.map((entry) => (
                <MealHistoryRow key={entry.id} entry={entry} />
              ))}
            </ScrollView>
          ) : !historyLoading ? (
            <View style={styles.historyEmpty}>
              <Ionicons name="time-outline" size={18} color={colors.inkFaint} />
              <Text variant="caption" color={colors.inkMuted} style={styles.historyEmptyText}>
                Todavía no marcaste ninguna receta como cocinada.
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <IngredientsFilterModal
        visible={ingredientsModalVisible}
        selected={selectedIngredients}
        onToggle={toggleIngredient}
        onClose={() => setIngredientsModalVisible(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, paddingBottom: spacing['4xl'], gap: spacing.xl },
  section: { gap: spacing.sm },
  chipRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  catalogError: { gap: spacing.sm, alignItems: 'flex-start' },
  catalogErrorText: { flex: 1 },
  onlyMineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: minTapSize,
    paddingVertical: spacing.xs,
  },
  onlyMineRowDisabled: { opacity: 0.5 },
  onlyMineLabel: { flex: 1 },
  ctaWrap: { marginTop: spacing.xs, gap: spacing.sm },
  ctaRow: { flexDirection: 'row', gap: spacing.md },
  ctaButton: { flex: 1 },
  ctaHint: { textAlign: 'center' },
  resultArea: { minHeight: 120 },
  recommendation: { gap: spacing.md },
  refineGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between' },
  historyRow: { gap: spacing.md, paddingRight: spacing.xl },
  historyEmpty: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  historyEmptyText: { flex: 1 },
});
