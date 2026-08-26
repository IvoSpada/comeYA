import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { Recipe } from '@/lib/recipes/types';
import type { SuggestedRecipe } from '@/lib/api/chat';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { RecipeCard } from '@/components/recipe/recipe-card';
import { SuggestionCard, type SuggestionSaveState } from './suggestion-card';

export interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  /** An existing catalog recipe the assistant matched — already in the DB, tappable. */
  recipe?: Recipe;
  /** A recipe the assistant invented — not in the DB until the user saves it. */
  suggestion?: SuggestedRecipe;
}

interface MessageBubbleProps {
  message: ChatMessage;
  /** Real, persisted favourite state for a catalog recipe (not a local bookmark). */
  isFavorite: boolean;
  favoritePending: boolean;
  onToggleFavorite: (recipe: Recipe) => void;
  suggestionState: SuggestionSaveState;
  onSaveSuggestion: () => void;
}

export function MessageBubble({
  message,
  isFavorite,
  favoritePending,
  onToggleFavorite,
  suggestionState,
  onSaveSuggestion,
}: MessageBubbleProps) {
  const colors = useColors();
  const styles = useStyles();
  const isUser = message.role === 'user';

  return (
    <View style={[styles.row, isUser ? styles.rowUser : styles.rowAssistant]}>
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}>
        <Text variant="body" color={isUser ? colors.onPrimary : colors.ink}>
          {message.text}
        </Text>
      </View>
      {message.recipe ? (
        <View style={styles.recipeWrap}>
          <RecipeCard recipe={message.recipe} variant="featured" onPress={() => router.push(`/recipe/${message.recipe!.id}`)} />
          <Pressable
            onPress={() => onToggleFavorite(message.recipe!)}
            disabled={favoritePending}
            accessibilityRole="button"
            accessibilityLabel={isFavorite ? 'Quitar de favoritas' : 'Guardar en favoritas'}
            accessibilityState={{ selected: isFavorite, disabled: favoritePending }}
            style={[styles.saveButton, favoritePending && styles.saveButtonPending]}
          >
            <Ionicons name={isFavorite ? 'heart' : 'heart-outline'} size={16} color={isFavorite ? colors.primary : colors.inkMuted} />
            <Text variant="label" color={isFavorite ? colors.primary : colors.inkMuted}>
              {isFavorite ? 'En favoritas' : 'Guardar en favoritas'}
            </Text>
          </Pressable>
        </View>
      ) : null}
      {message.suggestion ? (
        <SuggestionCard suggestion={message.suggestion} state={suggestionState} onSave={onSaveSuggestion} />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  row: { gap: spacing.sm, maxWidth: '86%' },
  rowUser: { alignSelf: 'flex-end' },
  rowAssistant: { alignSelf: 'flex-start' },
  bubble: { borderRadius: radii.lg, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  bubbleUser: { backgroundColor: c.primary, borderBottomRightRadius: radii.sm },
  bubbleAssistant: { backgroundColor: c.surfaceMuted, borderBottomLeftRadius: radii.sm },
  recipeWrap: { gap: spacing.sm },
  saveButton: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start' },
  saveButtonPending: { opacity: 0.5 },
}));
