import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, TextInput, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { filterCatalog, matchesSearch, type MealCourse, type TimeBand } from '@/lib/recipes/filters';
import { useCatalog, useOwnRecipeCount, invalidateCatalog } from '@/hooks/use-catalog';
import { useCooldown } from '@/hooks/use-cooldown';
import { ApiError } from '@/lib/api/client';
import { importRecipeFromUrl, type CatalogQuery } from '@/lib/api/recipes';
import { cacheRecipe } from '@/lib/recipes/recipe-cache';
import { useFavorites } from '@/lib/favorites/favorites-store';
import { clearCountries, useCountryFilter } from '@/lib/filters/country-filter-store';
import { useToast } from '@/lib/ui/toast-context';
import type { Recipe, RecipeComplexity, RecipeSummary } from '@/lib/recipes/types';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { CATALOG_PAGE_SIZE } from '@/lib/constants/pagination';
import { SectionLabel } from '@/components/branding/section-label';
import { FilterChip } from '@/components/filters/filter-chip';
import { CountryFilterRow } from '@/components/filters/country-filter-row';
import { GRID_CARD_BODY_HEIGHT, RecipeCard } from '@/components/recipe/recipe-card';
import { ImportRecipeSheet } from '@/components/import/import-recipe-sheet';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing, minTapSize } from '@/lib/theme/tokens';

/** 90 -> "1:30", 45 -> "45s". Una cuenta en minutos se lee mejor que "312s". */
function formatCooldown(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

const COMPLEXITY_OPTIONS: { value: RecipeComplexity; label: string }[] = [
  { value: 'simple', label: 'Simple' },
  { value: 'medio', label: 'Medio' },
  { value: 'complejo', label: 'Complejo' },
];

const TIME_OPTIONS: { value: TimeBand; label: string }[] = [
  { value: '15', label: 'Hasta 15 min' },
  { value: '30', label: 'Hasta 30 min' },
  { value: '60plus', label: '60 min+' },
];

/**
 * Mismos dos cursos que los botones del Inicio, y con los mismos íconos, para
 * que se lea como el mismo concepto en las dos pantallas. Lo resuelve Postgres
 * con el tag 'postre'/'dulce' (`?course=`), igual que el conteo del Inicio.
 */
const COURSE_OPTIONS: { value: MealCourse; label: string; icon: 'restaurant-outline' | 'ice-cream-outline' }[] = [
  { value: 'comida', label: 'Comida', icon: 'restaurant-outline' },
  { value: 'postre', label: 'Postre', icon: 'ice-cream-outline' },
];

/**
 * Con 12.675 recetas la lista mantiene cientos de celdas vivas. Estos valores
 * achican esa ventana: por defecto RN monta ~10 pantallas de celdas para cada
 * lado y nunca las saca del árbol nativo.
 */
const WINDOW_SIZE = 7;
const INITIAL_NUM_TO_RENDER = 8;
const MAX_TO_RENDER_PER_BATCH = 8;

/**
 * Una celda de la grilla. Existe para que el `onPress` no sea una arrow nueva
 * por celda en cada render: acá adentro sólo cambia cuando cambia el id, así
 * que el `memo` de `RecipeCard` efectivamente corta el re-render.
 */
const CatalogGridItem = memo(function CatalogGridItem({
  recipe,
  onSelect,
}: {
  recipe: RecipeSummary;
  onSelect: (id: string) => void;
}) {
  const styles = useStyles();
  const handlePress = useCallback(() => onSelect(recipe.id), [onSelect, recipe.id]);

  return (
    <View style={styles.gridItem}>
      <RecipeCard recipe={recipe} variant="grid" onPress={handlePress} />
    </View>
  );
});

interface HeaderProps {
  search: string;
  onSearchChange: (value: string) => void;
  course: MealCourse | null;
  onCourseChange: (value: MealCourse) => void;
  complexity: RecipeComplexity | null;
  onComplexityChange: (value: RecipeComplexity) => void;
  time: TimeBand | null;
  onTimeChange: (value: TimeBand) => void;
  onlyMine: boolean;
  onToggleOnlyMine: () => void;
  ownRecipeCount: number;
  onlyFavorites: boolean;
  onToggleOnlyFavorites: () => void;
  favoriteCount: number;
  loading: boolean;
  resultCount: number;
  /** Mensaje del backend cuando la búsqueda falló y hay resultados viejos en pantalla. */
  error: string | null;
  onRetry: () => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
}

/**
 * Memoizado a propósito: vive dentro de la FlatList y contiene el buscador.
 * Si fuera JSX inline, cada tecla le daría una identidad nueva y `FlatList`
 * repintaría el árbol entero junto con las celdas.
 */
const ListHeader = memo(function ListHeader({
  search,
  onSearchChange,
  course,
  onCourseChange,
  complexity,
  onComplexityChange,
  time,
  onTimeChange,
  onlyMine,
  onToggleOnlyMine,
  ownRecipeCount,
  onlyFavorites,
  onToggleOnlyFavorites,
  favoriteCount,
  loading,
  resultCount,
  error,
  onRetry,
  hasActiveFilters,
  onClearFilters,
}: HeaderProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.header}>
      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={18} color={colors.inkFaint} style={styles.searchIcon} />
        <TextInput
          value={search}
          onChangeText={onSearchChange}
          placeholder="Buscar recetas…"
          placeholderTextColor={colors.inkFaint}
          style={styles.searchInput}
        />
        {search.length > 0 ? (
          <Pressable
            onPress={() => onSearchChange('')}
            accessibilityRole="button"
            accessibilityLabel="Limpiar búsqueda"
            style={styles.clearButton}
          >
            <Ionicons name="close-circle" size={18} color={colors.inkFaint} />
          </Pressable>
        ) : null}
      </View>

      <Checkbox
        label="Solo lo que yo subí (reels/TikTok)"
        accessibilityLabel="Mostrar solo las recetas que subí de reels o TikTok"
        checked={onlyMine}
        count={ownRecipeCount}
        disabled={ownRecipeCount === 0}
        onPress={onToggleOnlyMine}
      />

      <Checkbox
        label="Solo mis favoritas"
        accessibilityLabel="Mostrar solo mis recetas favoritas"
        checked={onlyFavorites}
        count={favoriteCount}
        disabled={favoriteCount === 0}
        onPress={onToggleOnlyFavorites}
      />

      <View style={styles.section}>
        <SectionLabel>Tipo de plato</SectionLabel>
        <View style={styles.chipRow}>
          {COURSE_OPTIONS.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              icon={option.icon}
              selected={course === option.value}
              onPress={() => onCourseChange(option.value)}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <SectionLabel>Complejidad</SectionLabel>
        <View style={styles.chipRow}>
          {COMPLEXITY_OPTIONS.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              selected={complexity === option.value}
              onPress={() => onComplexityChange(option.value)}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <SectionLabel>Tiempo</SectionLabel>
        <View style={styles.chipRow}>
          {TIME_OPTIONS.map((option) => (
            <FilterChip
              key={option.value}
              label={option.label}
              selected={time === option.value}
              onPress={() => onTimeChange(option.value)}
            />
          ))}
        </View>
      </View>

      <CountryFilterRow />

      {/* Cuando la lista ya tiene recetas, un fallo de red no vacía la grilla:
          sin este aviso la búsqueda fallaba en silencio y quedaban a la vista
          los resultados de la búsqueda anterior como si fueran los nuevos. */}
      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="cloud-offline-outline" size={16} color={colors.danger} />
          <Text variant="caption" color={colors.danger} style={styles.errorText}>
            {error}
          </Text>
          <Pressable onPress={onRetry} accessibilityRole="button" hitSlop={8}>
            <Text variant="caption" color={colors.primary} weight="700">
              Reintentar
            </Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.resultRow}>
        <Text variant="caption" color={colors.inkMuted}>
          {loading
            ? 'Cargando recetas…'
            : `${resultCount} ${resultCount === 1 ? 'receta encontrada' : 'recetas encontradas'}`}
        </Text>
        {hasActiveFilters ? (
          <Pressable onPress={onClearFilters} accessibilityRole="button">
            <Text variant="caption" color={colors.primary} weight="700">
              Limpiar filtros
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
});

export function Recetas() {
  const colors = useColors();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const numColumns = width >= 900 ? 4 : width >= 640 ? 3 : 2;
  const listRef = useRef<FlatList<RecipeSummary>>(null);

  const [search, setSearch] = useState('');
  const [course, setCourse] = useState<MealCourse | null>(null);
  const [complexity, setComplexity] = useState<RecipeComplexity | null>(null);
  const [time, setTime] = useState<TimeBand | null>(null);
  const [importVisible, setImportVisible] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [importing, setImporting] = useState(false);

  /**
   * El backend limita cuántas recetas se pueden importar por hora (cada una
   * descarga un video y lo procesa con IA). Si contesta 429, el botón queda
   * deshabilitado con la cuenta regresiva en vez de dejar reintentar en vano.
   */
  const importCooldown = useCooldown();

  const selectedCountries = useCountryFilter();
  const { showToast } = useToast();
  const { favorites } = useFavorites();
  const ownRecipeCount = useOwnRecipeCount();

  /**
   * Los filtros los resuelve Postgres: el catálogo tiene ~12.675 recetas, así
   * que ya no se baja entero. Con "solo favoritas" prendido esto no se usa —
   * ahí la lista sale del store de favoritos, que sí está completo en memoria.
   */
  const query = useMemo<CatalogQuery>(
    () => ({
      course,
      complexity,
      time,
      countries: [...selectedCountries],
      search,
      onlyMine,
    }),
    [course, complexity, time, selectedCountries, search, onlyMine]
  );

  const {
    recipes: catalogPage,
    total: catalogTotal,
    page: catalogPageNumber,
    totalPages: catalogTotalPages,
    loading: catalogLoading,
    error: catalogError,
    reload: reloadCatalog,
    goToPage: goToCatalogPage,
  } = useCatalog(query);

  /** Página local de favoritas: son pocas y ya están en memoria, así que se corta acá. */
  const [favoritesPage, setFavoritesPage] = useState(1);

  /**
   * Las favoritas ya están todas en memoria (el backend las manda enteras), así
   * que acá sí se filtra local. El early-return importa: sin él este barrido
   * corría en cada tecla aunque el modo favoritas estuviera apagado y el
   * resultado se tirara.
   */
  const filteredFavorites = useMemo(() => {
    if (!onlyFavorites) return [];
    const byChips = filterCatalog(favorites, { course, complexity, time, countries: [...selectedCountries] });
    const scoped = onlyMine ? byChips.filter((recipe) => recipe.source === 'user') : byChips;
    return scoped.filter((recipe) => matchesSearch(recipe, search));
  }, [onlyFavorites, favorites, course, complexity, time, selectedCountries, onlyMine, search]);

  // Las favoritas se paginan en memoria con el mismo tamaño de página que el
  // catálogo, así las dos vistas se comportan igual.
  const favoritesTotalPages = Math.max(1, Math.ceil(filteredFavorites.length / CATALOG_PAGE_SIZE));
  const favoritesSlice = useMemo(
    () => filteredFavorites.slice((favoritesPage - 1) * CATALOG_PAGE_SIZE, favoritesPage * CATALOG_PAGE_SIZE),
    [filteredFavorites, favoritesPage]
  );

  // Si al filtrar quedan menos páginas de las que había, la actual puede no existir.
  useEffect(() => {
    if (favoritesPage > favoritesTotalPages) setFavoritesPage(1);
  }, [favoritesPage, favoritesTotalPages]);

  const results: RecipeSummary[] = onlyFavorites ? favoritesSlice : catalogPage;
  const resultCount = onlyFavorites ? filteredFavorites.length : catalogTotal;
  const loading = onlyFavorites ? false : catalogLoading;
  const page = onlyFavorites ? favoritesPage : catalogPageNumber;
  const totalPages = onlyFavorites ? favoritesTotalPages : catalogTotalPages;

  const hasActiveFilters =
    Boolean(search.trim()) ||
    course !== null ||
    complexity !== null ||
    time !== null ||
    onlyMine ||
    onlyFavorites ||
    selectedCountries.length > 0;

  const clearFilters = useCallback(() => {
    setSearch('');
    setCourse(null);
    setComplexity(null);
    setTime(null);
    setOnlyMine(false);
    setOnlyFavorites(false);
    setFavoritesPage(1);
    clearCountries();
  }, []);

  // Volver a tocar el chip activo lo apaga: es la única forma de volver a
  // "comida y postre" sin usar "Limpiar filtros".
  const toggleCourse = useCallback((value: MealCourse) => {
    setCourse((current) => (current === value ? null : value));
  }, []);

  const toggleComplexity = useCallback((value: RecipeComplexity) => {
    setComplexity((current) => (current === value ? null : value));
  }, []);

  const toggleTime = useCallback((value: TimeBand) => {
    setTime((current) => (current === value ? null : value));
  }, []);

  const toggleOnlyMine = useCallback(() => setOnlyMine((value) => !value), []);

  // Cambiar de modo arranca de la página 1: la 4 de las favoritas no es la 4
  // del catálogo.
  const toggleOnlyFavorites = useCallback(() => {
    setOnlyFavorites((value) => !value);
    setFavoritesPage(1);
  }, []);

  /**
   * Fire-and-forget: the sheet closes immediately and the extraction (~30s of
   * download + Gemini) keeps running while the user does whatever they want.
   * The result arrives as a tappable toast that opens the finished recipe.
   */
  const handleStartImport = (url: string) => {
    setImportVisible(false);
    setImporting(true);
    showToast({ message: 'Extrayendo la receta del video…', busy: true, duration: 0 });

    importRecipeFromUrl(url)
      .then((recipe: Recipe) => {
        cacheRecipe(recipe);
        // Home/Recetas may be mounted with a stale list — refetch so the new one shows.
        invalidateCatalog();
        showToast({
          message: `Receta lista: ${recipe.title}`,
          icon: 'sparkles',
          actionLabel: 'Ver',
          onPress: () => router.push(`/recipe/${recipe.id}`),
          duration: 6000,
        });
      })
      .catch((error) => {
        // Un tope de uso se rechaza al instante, no después de los ~30s de
        // extracción: no hace falta un toast pegajoso, alcanza con avisar y
        // apagar el botón el tiempo que diga el backend.
        if (error instanceof ApiError && error.isRateLimited) {
          importCooldown.start(error.retryAfter ?? 300);
          showToast({ message: error.message, icon: 'hourglass', duration: 5000 });
          return;
        }
        // Sticky a propósito: para cuando esto falla ya pasaron ~30s y la
        // persona está mirando otra cosa. Se cierra tocándolo, no solo.
        showToast({
          message: error instanceof Error ? error.message : 'No pudimos extraer la receta.',
          icon: 'alert-circle',
          duration: 0,
          dismissible: true,
        });
      })
      .finally(() => setImporting(false));
  };

  // Identidades estables: `renderItem` y `keyExtractor` invalidan TODAS las
  // celdas montadas cada vez que cambian, y antes se recreaban en cada render.
  const handleSelectRecipe = useCallback((id: string) => router.push(`/recipe/${id}`), []);

  const renderItem = useCallback(
    ({ item }: { item: RecipeSummary }) => <CatalogGridItem recipe={item} onSelect={handleSelectRecipe} />,
    [handleSelectRecipe]
  );

  const keyExtractor = useCallback((item: RecipeSummary) => item.id, []);

  /**
   * Alto exacto de una fila, sin medirla. La imagen es `aspectRatio: 1`, así
   * que la celda mide (ancho de columna) + el cuerpo, que tiene alto fijo.
   */
  const rowHeight = useMemo(() => {
    const available = width - spacing.xl * 2 - spacing.md * (numColumns - 1);
    return available / numColumns + GRID_CARD_BODY_HEIGHT + spacing.md;
  }, [width, numColumns]);

  const getItemLayout = useCallback(
    (_data: ArrayLike<RecipeSummary> | null | undefined, index: number) => ({
      length: rowHeight,
      offset: rowHeight * Math.floor(index / numColumns),
      index,
    }),
    [rowHeight, numColumns]
  );

  /**
   * Cambiar de página tiene que devolverte arriba: si no, quedás en mitad de
   * la grilla nueva sin saber que cambió.
   */
  const handleChangePage = useCallback(
    (next: number) => {
      if (onlyFavorites) setFavoritesPage(next);
      else goToCatalogPage(next);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    },
    [onlyFavorites, goToCatalogPage]
  );

  const listFooter = useMemo(() => {
    if (results.length === 0) return null;
    return <Pagination page={page} totalPages={totalPages} onChange={handleChangePage} busy={loading} />;
  }, [results.length, page, totalPages, handleChangePage, loading]);

  // Se construye sólo cuando la lista está realmente vacía; antes se alocaba
  // un EmptyState en cada render aunque hubiera resultados.
  const listEmpty = useMemo(() => {
    if (results.length > 0) return null;
    if (loading) {
      return (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      );
    }
    if (catalogError && !onlyFavorites) {
      return (
        <EmptyState icon="cloud-offline-outline" title="No pudimos cargar las recetas" description={catalogError}>
          <Button label="Reintentar" onPress={reloadCatalog} />
        </EmptyState>
      );
    }
    if (onlyMine && ownRecipeCount === 0) {
      return (
        <EmptyState
          icon="videocam-outline"
          title="Todavía no subiste ninguna receta"
          description='Importá una con "Agregar receta desde video" ahí abajo.'
        />
      );
    }
    if (onlyFavorites && favorites.length === 0) {
      return (
        <EmptyState
          icon="heart-outline"
          title="Todavía no tenés favoritas"
          description="Abrí una receta y tocá el corazón para guardarla acá."
        />
      );
    }
    if (selectedCountries.length > 0) {
      return (
        <EmptyState
          icon="search-outline"
          title="No encontramos recetas de ese origen"
          description="Probá sumando otro país desde “Otros”, o sacá algún filtro."
        />
      );
    }
    return (
      <EmptyState
        icon="search-outline"
        title="No encontramos recetas"
        description="Probá con otra búsqueda o ajustá los filtros."
      />
    );
  }, [
    results.length,
    loading,
    catalogError,
    onlyFavorites,
    onlyMine,
    ownRecipeCount,
    favorites.length,
    selectedCountries.length,
    reloadCatalog,
    // El memo pinta con la paleta activa: sin estas dos, al cambiar de tema el
    // estado vacio se quedaba con los colores del tema anterior.
    colors.primary,
    styles.centerState,
  ]);

  return (
    <Screen>
      <FlatList
        ref={listRef}
        key={numColumns}
        data={results}
        keyExtractor={keyExtractor}
        numColumns={numColumns}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        columnWrapperStyle={numColumns > 1 ? styles.row : undefined}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        windowSize={WINDOW_SIZE}
        initialNumToRender={INITIAL_NUM_TO_RENDER}
        maxToRenderPerBatch={MAX_TO_RENDER_PER_BATCH}
        removeClippedSubviews
        ListFooterComponent={listFooter}
        ListEmptyComponent={listEmpty}
        ListHeaderComponent={
          <ListHeader
            search={search}
            onSearchChange={setSearch}
            course={course}
            onCourseChange={toggleCourse}
            complexity={complexity}
            onComplexityChange={toggleComplexity}
            time={time}
            onTimeChange={toggleTime}
            onlyMine={onlyMine}
            onToggleOnlyMine={toggleOnlyMine}
            ownRecipeCount={ownRecipeCount}
            onlyFavorites={onlyFavorites}
            onToggleOnlyFavorites={toggleOnlyFavorites}
            favoriteCount={favorites.length}
            loading={loading}
            resultCount={resultCount}
            error={onlyFavorites ? null : catalogError}
            onRetry={reloadCatalog}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={clearFilters}
          />
        }
      />

      <View style={styles.footer}>
        <Button
          label={
            importCooldown.active
              ? `Esperá ${formatCooldown(importCooldown.secondsLeft)} para importar otra`
              : importing
                ? 'Extrayendo receta…'
                : 'Agregar receta desde video'
          }
          icon={importCooldown.active ? 'hourglass-outline' : 'videocam-outline'}
          fullWidth
          disabled={importing || importCooldown.active}
          onPress={() => setImportVisible(true)}
        />
      </View>

      <ImportRecipeSheet
        visible={importVisible}
        onClose={() => setImportVisible(false)}
        onSubmit={handleStartImport}
      />
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  header: { gap: spacing.lg, marginBottom: spacing.lg },
  listContent: { padding: spacing.xl, paddingBottom: spacing['5xl'] + minTapSize },
  row: { gap: spacing.md },
  gridItem: { flex: 1, marginBottom: spacing.md },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: minTapSize,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    backgroundColor: c.surface,
  },
  searchIcon: { marginRight: spacing.sm },
  searchInput: { flex: 1, color: c.ink, fontSize: 15, paddingVertical: spacing.sm },
  clearButton: { padding: spacing.xs },
  section: { gap: spacing.sm },
  chipRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  resultRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: c.dangerSoft,
  },
  errorText: { flex: 1 },
  centerState: { paddingVertical: spacing['3xl'], alignItems: 'center' },
  footer: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    bottom: spacing.lg,
  },
}));
