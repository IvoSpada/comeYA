import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { Recipe } from '@/lib/recipes/types';
import type { SuggestedRecipe } from '@/lib/api/chat';
import { colors } from '@/lib/theme/colors';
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
  isRecipeSaved: boolean;
  onToggleSave: (recipeId: string) => void;
  suggestionState: SuggestionSaveState;
  onSaveSuggestion: () => void;
}

export function MessageBubble({
  message,
  isRecipeSaved,
  onToggleSave,
  suggestionState,
  onSaveSuggestion,
}: MessageBubbleProps) {
  const isUser = message.role === 'user';

  return (
    <View style={[styles.row, isUser ? styles.rowUser : styles.rowAssistant]}>
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}>
        <Text variant="body" color={isUser ? colors.white : colors.ink}>
          {message.text}
        </Text>
      </View>
      {message.recipe ? (
        <View style={styles.recipeWrap}>
          <RecipeCard recipe={message.recipe} variant="featured" onPress={() => router.push(`/recipe/${message.recipe!.id}`)} />
          <Pressable
            onPress={() => onToggleSave(message.recipe!.id)}
            accessibilityRole="button"
            accessibilityLabel={isRecipeSaved ? 'Quitar de guardadas' : 'Guardar receta'}
            style={styles.saveButton}
          >
            <Ionicons name={isRecipeSaved ? 'checkmark-circle' : 'bookmark-outline'} size={16} color={isRecipeSaved ? colors.accent : colors.primary} />
            <Text variant="label" color={isRecipeSaved ? colors.accent : colors.primary}>
              {isRecipeSaved ? 'Guardada' : 'Guardar receta'}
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

const styles = StyleSheet.create({
  row: { gap: spacing.sm, maxWidth: '86%' },
  rowUser: { alignSelf: 'flex-end' },
  rowAssistant: { alignSelf: 'flex-start' },
  bubble: { borderRadius: radii.lg, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  bubbleUser: { backgroundColor: colors.primary, borderBottomRightRadius: radii.sm },
  bubbleAssistant: { backgroundColor: colors.surfaceMuted, borderBottomLeftRadius: radii.sm },
  recipeWrap: { gap: spacing.sm },
  saveButton: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start' },
});
