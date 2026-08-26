import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/auth-context';
import { getGreeting } from '@/lib/time/greeting';
import { fetchMealHistory, type MealHistoryEntry } from '@/lib/api/meals';
import { fetchCourseCounts, fetchRecommendation, type CatalogQuery, type CourseCounts } from '@/lib/api/recipes';
import { refineTags, stepComplexity } from '@/lib/recipes/recommend';
import { getSeenRecommendations, rememberRecommendation, resetSeenRecommendations } from '@/lib/recipes/seen-recommendations';
import { useOwnRecipeCount } from '@/hooks/use-catalog';
import { useCountryFilter } from '@/lib/filters/country-filter-store';
import type { MealCourse, TimeBand } from '@/lib/recipes/filters';
import type { Recipe, RecipeComplexity } from '@/lib/recipes/types';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { EmptyState } from '@/components/ui/empty-state';
import { LoadingState } from '@/components/ui/loading-state';
import { SectionLabel } from '@/components/branding/section-label';
import { FilterChip } from '@/components/filters/filter-chip';
import { CountryFilterRow } from '@/components/filters/country-filter-row';
import { IngredientsFilterModal } from '@/components/filters/ingredients-filter-modal';
import { RecipeCard } from '@/components/recipe/recipe-card';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { spacing } from '@/lib/theme/tokens';
import { RefineActionTile } from './refine-action-tile';
import { MealHistoryRow } from './meal-history-row';

/** Mismo criterio que `use-catalog`: los filtros se tocan de a ráfagas. */
const COUNTS_DEBOUNCE_MS = 250;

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

type RefineAction = 'parecido' | 'diferente' | 'simple' | 'elaborado';

export function Home() {
  const colors = useColors();
  const styles = useStyles();
  const { user } = useAuth();
  const firstName = user?.name?.trim().split(' ')[0] || 'che';

  const [selectedComplexity, setSelectedComplexity] = useState<RecipeComplexity | null>(null);
  const [selectedTime, setSelectedTime] = useState<TimeBand | null>(null);
  const [selectedIngredients, setSelectedIngredients] = useState<string[]>([]);
  const [ingredientsModalVisible, setIngredientsModalVisible] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);

  const selectedCountries = useCountryFilter();
  const ownRecipeCount = useOwnRecipeCount();

  const [mode, setMode] = useState<MealCourse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [recommendedRecipe, setRecommendedRecipe] = useState<Recipe | null>(null);
  const [recommendError, setRecommendError] = useState<string | null>(null);
  /** Aviso de "ya viste todas, empezamos de nuevo" — no es un error, es información. */
  const [cycleNotice, setCycleNotice] = useState<string | null>(null);

  /**
   * Todos los filtros activos, ya con la forma que viaja al backend. Postgres
   * es el que filtra ahora: el catálogo tiene ~12.500 recetas y traerlas todas
   * para filtrar en memoria serían ~27 MB por request.
   */
  const filters = useMemo<CatalogQuery>(
    () => ({
      complexity: selectedComplexity,
      time: selectedTime,
      ingredients: selectedIngredients,
      countries: [...selectedCountries],
      onlyMine,
    }),
    [selectedComplexity, selectedTime, selectedIngredients, selectedCountries, onlyMine]
  );
  const filtersKey = JSON.stringify(filters);

  /**
   * Cuántas recetas hay de cada curso con los filtros puestos. Es lo que
   * habilita o deshabilita cada botón: sin esto el Inicio no sabría si tiene
   * algo para recomendar hasta después de tocarlo.
   *
   * Los dos números llegan en un solo request (`/recipes/counts`), y los
   * anteriores se conservan mientras el nuevo está en vuelo: si se limpiaran,
   * los dos CTA parpadearían deshabilitados en cada toque de filtro.
   */
  const [counts, setCounts] = useState<CourseCounts | null>(null);
  const [countsError, setCountsError] = useState<string | null>(null);
  const countsRequest = useRef(0);
  const hasCountedOnce = useRef(false);

  useEffect(() => {
    const current = ++countsRequest.current;
    setCountsError(null);

    const parsed: CatalogQuery = JSON.parse(filtersKey);

    const run = () => {
      fetchCourseCounts(parsed)
        .then((next) => {
          if (current !== countsRequest.current) return;
          setCounts(next);
          hasCountedOnce.current = true;
        })
        .catch((error) => {
          if (current !== countsRequest.current) return;
          setCountsError(error instanceof Error ? error.message : 'No pudimos cargar las recetas.');
        });
    };

    // El primer conteo no espera: el debounce está para las ráfagas (elegir
    // cinco ingredientes en el modal disparaba una request por tap).
    if (!hasCountedOnce.current) {
      run();
      return;
    }

    const timer = setTimeout(run, COUNTS_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [filtersKey]);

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
    setCycleNotice(null);
  };

  const countsLoading = counts === null && countsError === null;

  /**
   * Cada botón se habilita sólo cuando su propio curso tiene candidatas con
   * todos los filtros puestos, así una combinación imposible ("solo mías" +
   * Argentina + 15 min) se explica en vez de fallar al tocarla.
   */
  const canRecommendCourse = (course: MealCourse) =>
    !countsLoading && !countsError && (counts?.[course] ?? 0) > 0;

  /**
   * Pide una receta al azar sin repetir las que ya salieron en esta sesión.
   *
   * Los ids vistos se excluyen en el `WHERE`, así que el sorteo lo hace
   * Postgres entre las que quedan: el cliente no pide y descarta. Cuando el
   * pool se agota (con "Argentina + complejo" son 33 recetas, se agota rápido)
   * se vuelve a preguntar sin la lista antes de decir que no hay nada, y se
   * arranca de nuevo avisando — es la verdad y deja el botón usable.
   */
  const requestRecommendation = async (course: MealCourse, extra: CatalogQuery = {}) => {
    setMode(course);
    setIsLoading(true);
    setRecommendError(null);
    setCycleNotice(null);

    try {
      const excludeIds = getSeenRecommendations();
      let { recipe } = await fetchRecommendation({ ...filters, ...extra, course, excludeIds });
      let restarted = false;

      if (!recipe && excludeIds.length > 0) {
        // La última que mostramos sigue afuera del sorteo: sin esto, cerrar el
        // ciclo podía devolver justo la que la persona acababa de ver, que es
        // la repetición más obvia de todas. `getSeenRecommendations` viene de
        // la más vieja a la más nueva.
        const lastShown = excludeIds[excludeIds.length - 1];
        resetSeenRecommendations();
        restarted = true;
        recipe = (await fetchRecommendation({ ...filters, ...extra, course, excludeIds: [lastShown] })).recipe;

        // Caso borde: los filtros dejan una sola receta. Ahí mostrarla de nuevo
        // es mejor que decir que no hay ninguna, porque sí la hay.
        if (!recipe) recipe = (await fetchRecommendation({ ...filters, ...extra, course })).recipe;
      }

      if (!recipe) {
        setRecommendError('Con esos filtros no nos queda ninguna receta. Probá sacando alguno.');
        return;
      }

      rememberRecommendation(recipe.id);
      setRecommendedRecipe(recipe);
      if (restarted) {
        setCycleNotice('Ya te mostramos todas las recetas con esos filtros, así que volvemos a empezar.');
      }
    } catch (error) {
      setRecommendError(error instanceof Error ? error.message : 'No pudimos elegir una receta.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestRecommendation = (course: MealCourse) => {
    if (!canRecommendCourse(course) || isLoading) return;
    setRecommendedRecipe(null);
    void requestRecommendation(course);
  };

  /**
   * Los tiles refinan sin salirse del curso ni de los filtros activos. El
   * criterio se manda al backend (`tag` / `notTag` / `complexity`) porque la
   * elección ya no se hace sobre un pool local.
   */
  const handleRefine = (action: RefineAction) => {
    if (!recommendedRecipe || !mode || isLoading) return;

    const extra: CatalogQuery = { excludeId: recommendedRecipe.id };
    if (action === 'parecido') extra.tags = refineTags(recommendedRecipe);
    else if (action === 'diferente') extra.notTags = refineTags(recommendedRecipe);
    else extra.complexity = stepComplexity(recommendedRecipe.complexity, action === 'simple' ? 'down' : 'up');

    void requestRecommendation(mode, extra);
  };

  const ctaHint = countsError
    ? `No pudimos cargar las recetas. ${countsError}`
    : countsLoading
      ? 'Cargando recetas…'
      : onlyMine && ownRecipeCount === 0
        ? 'Todavía no subiste ninguna receta. Importá una desde “Agregar receta desde video” en Recetas.'
        : counts && counts.comida === 0 && counts.postre === 0
          ? 'Con esos filtros no nos queda ninguna receta. Probá sacando alguno.'
          : counts && counts.comida === 0
            ? 'Con esos filtros no hay comidas — probá con postre o sacá algún filtro.'
            : counts && counts.postre === 0
              ? 'Con esos filtros no hay postres — probá con comida o sacá algún filtro.'
              : null;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.greetingRow}>
          <Text variant="display" style={styles.greeting}>
            {getGreeting()}, {firstName}
          </Text>
          <ThemeToggle />
        </View>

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

        <CountryFilterRow />

        <Button
          variant="ghost"
          size="md"
          icon="options-outline"
          label={selectedIngredients.length > 0 ? `Más filtros (${selectedIngredients.length} ingredientes)` : 'Más filtros'}
          onPress={() => setIngredientsModalVisible(true)}
          fullWidth
        />

        <Checkbox
          label="Solo lo que yo subí (reels/TikTok)"
          accessibilityLabel="Mostrar solo las recetas que subí de reels o TikTok"
          checked={onlyMine}
          count={ownRecipeCount}
          disabled={ownRecipeCount === 0}
          onPress={handleToggleOnlyMine}
        />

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
          {ctaHint ? (
            <Text variant="caption" color={countsError ? colors.danger : colors.inkMuted} style={styles.ctaHint}>
              {ctaHint}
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
              {recommendError ? (
                <View style={styles.refineError}>
                  <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
                  <Text variant="caption" color={colors.danger} style={styles.refineErrorText}>
                    {recommendError}
                  </Text>
                </View>
              ) : cycleNotice ? (
                <View style={styles.refineError}>
                  <Ionicons name="refresh-outline" size={16} color={colors.inkMuted} />
                  <Text variant="caption" color={colors.inkMuted} style={styles.refineErrorText}>
                    {cycleNotice}
                  </Text>
                </View>
              ) : null}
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
              description={recommendError ?? 'Ajustá lo que quieras (o dejalo así) y te sugerimos algo rico para cocinar.'}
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

const useStyles = makeStyles((c) => ({
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  // El saludo se queda con el ancho sobrante y corta si el nombre es largo,
  // en vez de empujar el boton fuera de la pantalla.
  greeting: { flex: 1 },
  content: { padding: spacing.xl, paddingBottom: spacing['4xl'], gap: spacing.xl },
  section: { gap: spacing.sm },
  chipRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  ctaWrap: { marginTop: spacing.xs, gap: spacing.sm },
  ctaRow: { flexDirection: 'row', gap: spacing.md },
  ctaButton: { flex: 1 },
  ctaHint: { textAlign: 'center' },
  resultArea: { minHeight: 120 },
  recommendation: { gap: spacing.md },
  refineError: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  refineErrorText: { flex: 1 },
  refineGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between' },
  historyRow: { gap: spacing.md, paddingRight: spacing.xl },
  historyEmpty: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  historyEmptyText: { flex: 1 },
}));
