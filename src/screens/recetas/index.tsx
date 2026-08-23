import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { filterCatalog, matchesSearch, type TimeBand } from '@/lib/recipes/filters';
import { useCatalog, invalidateCatalog } from '@/hooks/use-catalog';
import { importRecipeFromUrl } from '@/lib/api/recipes';
import { cacheRecipe } from '@/lib/recipes/recipe-cache';
import { useFavorites } from '@/lib/favorites/favorites-store';
import { useToast } from '@/lib/ui/toast-context';
import type { Recipe, RecipeComplexity } from '@/lib/recipes/types';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { SectionLabel } from '@/components/branding/section-label';
import { FilterChip } from '@/components/filters/filter-chip';
import { RecipeCard } from '@/components/recipe/recipe-card';
import { ImportRecipeSheet } from '@/components/import/import-recipe-sheet';
import { colors } from '@/lib/theme/colors';
import { radii, spacing, minTapSize } from '@/lib/theme/tokens';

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

export function Recetas() {
  const { width } = useWindowDimensions();
  const numColumns = width >= 900 ? 4 : width >= 640 ? 3 : 2;

  const { recipes: catalog, loading: catalogLoading, error: catalogError, reload: reloadCatalog } = useCatalog();

  const [search, setSearch] = useState('');
  const [complexity, setComplexity] = useState<RecipeComplexity | null>(null);
  const [time, setTime] = useState<TimeBand | null>(null);
  const [importVisible, setImportVisible] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [importing, setImporting] = useState(false);

  const { showToast } = useToast();
  const { favoriteIds } = useFavorites();

  /** Same source used by Home's tick — how many of the fetched recipes are the user's own imports. */
  const myRecipes = useMemo(() => catalog.filter((recipe) => recipe.source === 'user'), [catalog]);
  const favoriteCount = useMemo(
    () => catalog.filter((recipe) => favoriteIds.has(recipe.id)).length,
    [catalog, favoriteIds]
  );

  const hasActiveFilters =
    Boolean(search.trim()) || complexity !== null || time !== null || onlyMine || onlyFavorites;

  const results = useMemo(() => {
    let scoped = onlyMine ? myRecipes : catalog;
    if (onlyFavorites) scoped = scoped.filter((recipe) => favoriteIds.has(recipe.id));
    const byChips = filterCatalog(scoped, { complexity, time });
    return byChips.filter((recipe) => matchesSearch(recipe, search));
  }, [catalog, myRecipes, onlyMine, onlyFavorites, favoriteIds, search, complexity, time]);

  const clearFilters = () => {
    setSearch('');
    setComplexity(null);
    setTime(null);
    setOnlyMine(false);
    setOnlyFavorites(false);
  };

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
      .then((recipe) => {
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

  const renderItem = ({ item }: { item: Recipe }) => (
    <View style={styles.gridItem}>
      <RecipeCard recipe={item} variant="grid" onPress={() => router.push(`/recipe/${item.id}`)} />
    </View>
  );

  return (
    <Screen>
      <FlatList
        key={numColumns}
        data={results}
        keyExtractor={(item) => item.id}
        numColumns={numColumns}
        renderItem={renderItem}
        columnWrapperStyle={numColumns > 1 ? styles.row : undefined}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={18} color={colors.inkFaint} style={styles.searchIcon} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Buscar recetas…"
                placeholderTextColor={colors.inkFaint}
                style={styles.searchInput}
              />
              {search.length > 0 ? (
                <Pressable onPress={() => setSearch('')} accessibilityRole="button" accessibilityLabel="Limpiar búsqueda" style={styles.clearButton}>
                  <Ionicons name="close-circle" size={18} color={colors.inkFaint} />
                </Pressable>
              ) : null}
            </View>

            <Pressable
              onPress={() => setOnlyMine((value) => !value)}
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

            <Pressable
              onPress={() => setOnlyFavorites((value) => !value)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: onlyFavorites, disabled: favoriteCount === 0 }}
              accessibilityLabel="Mostrar solo mis recetas favoritas"
              disabled={favoriteCount === 0}
              style={[styles.onlyMineRow, favoriteCount === 0 ? styles.onlyMineRowDisabled : null]}
            >
              <Ionicons
                name={onlyFavorites ? 'checkbox' : 'square-outline'}
                size={22}
                color={favoriteCount === 0 ? colors.inkFaint : onlyFavorites ? colors.primary : colors.inkMuted}
              />
              <Text
                variant="label"
                color={favoriteCount === 0 ? colors.inkFaint : colors.ink}
                style={styles.onlyMineLabel}
              >
                Solo mis favoritas
              </Text>
              <Text variant="caption" color={colors.inkMuted}>
                ({favoriteCount})
              </Text>
            </Pressable>

            <View style={styles.section}>
              <SectionLabel>Complejidad</SectionLabel>
              <View style={styles.chipRow}>
                {COMPLEXITY_OPTIONS.map((option) => (
                  <FilterChip
                    key={option.value}
                    label={option.label}
                    selected={complexity === option.value}
                    onPress={() => setComplexity((current) => (current === option.value ? null : option.value))}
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
                    onPress={() => setTime((current) => (current === option.value ? null : option.value))}
                  />
                ))}
              </View>
            </View>

            <View style={styles.resultRow}>
              <Text variant="caption" color={colors.inkMuted}>
                {catalogLoading
                  ? 'Cargando recetas…'
                  : `${results.length} ${results.length === 1 ? 'receta encontrada' : 'recetas encontradas'}`}
              </Text>
              {hasActiveFilters ? (
                <Pressable onPress={clearFilters} accessibilityRole="button">
                  <Text variant="caption" color={colors.primary} weight="700">
                    Limpiar filtros
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          catalogLoading ? (
            <View style={styles.centerState}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : catalogError ? (
            <EmptyState icon="cloud-offline-outline" title="No pudimos cargar las recetas" description={catalogError}>
              <Button label="Reintentar" onPress={reloadCatalog} />
            </EmptyState>
          ) : onlyMine && myRecipes.length === 0 ? (
            <EmptyState
              icon="videocam-outline"
              title="Todavía no subiste ninguna receta"
              description='Importá una con "Agregar receta desde video" ahí abajo.'
            />
          ) : onlyFavorites && favoriteCount === 0 ? (
            <EmptyState
              icon="heart-outline"
              title="Todavía no tenés favoritas"
              description="Abrí una receta y tocá el corazón para guardarla acá."
            />
          ) : (
            <EmptyState
              icon="search-outline"
              title="No encontramos recetas"
              description="Probá con otra búsqueda o ajustá los filtros."
            />
          )
        }
      />

      <View style={styles.footer}>
        <Button
          label={importing ? 'Extrayendo receta…' : 'Agregar receta desde video'}
          icon="videocam-outline"
          fullWidth
          disabled={importing}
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

const styles = StyleSheet.create({
  header: { gap: spacing.lg, marginBottom: spacing.lg },
  listContent: { padding: spacing.xl, paddingBottom: spacing['5xl'] + minTapSize },
  row: { gap: spacing.md },
  gridItem: { flex: 1, marginBottom: spacing.md },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: minTapSize,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  searchIcon: { marginRight: spacing.sm },
  searchInput: { flex: 1, color: colors.ink, fontSize: 15, paddingVertical: spacing.sm },
  clearButton: { padding: spacing.xs },
  section: { gap: spacing.sm },
  onlyMineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: minTapSize,
    paddingVertical: spacing.xs,
  },
  onlyMineRowDisabled: { opacity: 0.5 },
  onlyMineLabel: { flex: 1 },
  chipRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  resultRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  centerState: { paddingVertical: spacing['3xl'], alignItems: 'center' },
  footer: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    bottom: spacing.lg,
  },
});
