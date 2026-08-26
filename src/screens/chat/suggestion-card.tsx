import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { SuggestedRecipe } from '@/lib/api/chat';
import { normalizeComplexity } from '@/lib/api/adapters';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { ComplexityBadge, TimeBadge } from '@/components/recipe/recipe-badges';

export type SuggestionSaveState =
  | { status: 'idle' }
  | { status: 'saving' }
  | { status: 'saved'; recipeId: string }
  | { status: 'error'; message: string };

interface SuggestionCardProps {
  suggestion: SuggestedRecipe;
  state: SuggestionSaveState;
  onSave: () => void;
}

/**
 * An assistant-invented recipe that is NOT in the DB yet. Deliberately styled
 * apart from RecipeCard (dashed border, "no guardada" header) so it never
 * reads as an already-saved recipe — it only becomes tappable once the user
 * saves it and it gets a real id.
 */
export function SuggestionCard({ suggestion, state, onSave }: SuggestionCardProps) {
  const colors = useColors();
  const styles = useStyles();
  const complexity = normalizeComplexity(suggestion.complexity);
  const minutes = Number(suggestion.time_minutes);
  const ingredientCount = suggestion.ingredients?.length ?? 0;
  const stepCount = suggestion.steps?.length ?? 0;
  const isSaved = state.status === 'saved';

  return (
    <View style={[styles.root, isSaved && styles.rootSaved]}>
      <View style={styles.headerRow}>
        <Ionicons
          name={isSaved ? 'checkmark-circle' : 'sparkles'}
          size={14}
          color={isSaved ? colors.accent : colors.primary}
        />
        <Text variant="caption" color={isSaved ? colors.accent : colors.primary} weight="600">
          {isSaved ? 'Guardada en tus recetas' : 'Receta nueva · todavía no guardada'}
        </Text>
      </View>

      <Text variant="subtitle" numberOfLines={2}>
        {suggestion.title}
      </Text>

      <View style={styles.badgeRow}>
        <ComplexityBadge complexity={complexity} size="sm" />
        {Number.isFinite(minutes) ? <TimeBadge minutes={minutes} size="sm" /> : null}
      </View>

      <Text variant="caption" color={colors.inkMuted}>
        {ingredientCount} {ingredientCount === 1 ? 'ingrediente' : 'ingredientes'} · {stepCount}{' '}
        {stepCount === 1 ? 'paso' : 'pasos'}
      </Text>

      {state.status === 'error' ? (
        <Text variant="caption" color={colors.danger}>
          {state.message}
        </Text>
      ) : null}

      {isSaved ? (
        <Pressable
          onPress={() => router.push(`/recipe/${state.recipeId}`)}
          accessibilityRole="button"
          accessibilityLabel="Ver la receta guardada"
          style={styles.viewLink}
        >
          <Text variant="label" color={colors.primary}>
            Ver receta
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.primary} />
        </Pressable>
      ) : (
        <Button
          label={state.status === 'saving' ? 'Guardando…' : state.status === 'error' ? 'Reintentar' : 'Guardar receta'}
          onPress={onSave}
          loading={state.status === 'saving'}
          variant={state.status === 'error' ? 'ghost' : 'primary'}
          icon="bookmark-outline"
          fullWidth
          accessibilityHint="La guarda en tus recetas, igual que una importada de un video"
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  rootSaved: { borderStyle: 'solid', borderColor: c.accent },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  badgeRow: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  viewLink: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start' },
}));
