import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { saveChatRecipe, sendChatMessage, type ChatHistoryTurn, type SuggestedRecipe } from '@/lib/api/chat';
import { cacheRecipe } from '@/lib/recipes/recipe-cache';
import { invalidateCatalog } from '@/hooks/use-catalog';
import { CHAT_OPENING_MESSAGE } from '@/lib/chat/mock-replies';
import { Screen } from '@/components/ui/screen';
import { Toast } from '@/components/ui/toast';
import { colors } from '@/lib/theme/colors';
import { radii, spacing, minTapSize } from '@/lib/theme/tokens';
import { MessageBubble, type ChatMessage } from './message-bubble';
import { type SuggestionSaveState } from './suggestion-card';
import { TypingIndicator } from './typing-indicator';

let messageIdSeq = 0;
function nextId(): string {
  messageIdSeq += 1;
  return `msg-${messageIdSeq}`;
}

const IDLE_SAVE_STATE: SuggestionSaveState = { status: 'idle' };
/** Roughly the input bar's height, so the toast floats above it instead of behind it. */
const INPUT_BAR_HEIGHT = 64;
const TOAST_DURATION_MS = 2600;

export function Chat() {
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: nextId(), role: 'assistant', text: CHAT_OPENING_MESSAGE }]);
  const [input, setInput] = useState('');
  const [isReplying, setIsReplying] = useState(false);
  const [savedRecipeIds, setSavedRecipeIds] = useState<string[]>([]);
  /** Save progress for assistant-invented recipes, keyed by the message that carries them. */
  const [suggestionStates, setSuggestionStates] = useState<Record<string, SuggestionSaveState>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const scrollToEnd = () => requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || isReplying) return;

    // Snapshot BEFORE pushing the new user message — this is exactly the prior
    // turns the backend needs as context; the new message goes separately.
    const history: ChatHistoryTurn[] = messages
      .filter((entry) => entry.role === 'user' || entry.role === 'assistant')
      .map((entry) => ({ role: entry.role, text: entry.text }));

    setMessages((current) => [...current, { id: nextId(), role: 'user', text }]);
    setInput('');
    setIsReplying(true);
    scrollToEnd();

    try {
      const { reply, recipe, suggestion } = await sendChatMessage(text, history);
      setMessages((current) => [
        ...current,
        {
          id: nextId(),
          role: 'assistant',
          text: reply,
          recipe: recipe ?? undefined,
          suggestion: suggestion ?? undefined,
        },
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No pudimos conectarnos. Probá de nuevo en un rato.';
      setMessages((current) => [...current, { id: nextId(), role: 'assistant', text: message }]);
    } finally {
      setIsReplying(false);
      scrollToEnd();
    }
  };

  const toggleSaved = (recipeId: string) => {
    setSavedRecipeIds((current) => (current.includes(recipeId) ? current.filter((id) => id !== recipeId) : [...current, recipeId]));
  };

  const handleSaveSuggestion = async (messageId: string, suggestion: SuggestedRecipe) => {
    const current = suggestionStates[messageId]?.status;
    // Guard against a double tap racing two inserts of the same recipe.
    if (current === 'saving' || current === 'saved') return;

    setSuggestionStates((states) => ({ ...states, [messageId]: { status: 'saving' } }));
    try {
      const saved = await saveChatRecipe(suggestion);
      // Cache it so "Ver receta" resolves instantly instead of refetching.
      cacheRecipe(saved);
      // Home/Recetas may already be mounted with a stale list — make them refetch
      // so the recipe really is there when the toast says it was saved.
      invalidateCatalog();
      setSuggestionStates((states) => ({ ...states, [messageId]: { status: 'saved', recipeId: saved.id } }));
      setToastMessage('Receta guardada en tus recetas');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No pudimos guardar la receta.';
      setSuggestionStates((states) => ({ ...states, [messageId]: { status: 'error', message } }));
    }
  };

  const sendDisabled = input.trim().length === 0 || isReplying;

  return (
    <Screen>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={8}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <MessageBubble
              message={item}
              isRecipeSaved={Boolean(item.recipe && savedRecipeIds.includes(item.recipe.id))}
              onToggleSave={toggleSaved}
              suggestionState={suggestionStates[item.id] ?? IDLE_SAVE_STATE}
              onSaveSuggestion={() => item.suggestion && handleSaveSuggestion(item.id, item.suggestion)}
            />
          )}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          ListFooterComponent={isReplying ? <TypingIndicator /> : null}
          onContentSizeChange={scrollToEnd}
        />

        <View style={styles.inputRow}>
          <Pressable
            onPress={() => router.push('/(tabs)/recetas')}
            accessibilityRole="button"
            accessibilityLabel="Importar receta desde video"
            style={styles.iconButton}
          >
            <Ionicons name="videocam-outline" size={20} color={colors.inkMuted} />
          </Pressable>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Contame qué tenés ganas de comer…"
            placeholderTextColor={colors.inkFaint}
            style={styles.input}
            multiline
            returnKeyType="send"
            onSubmitEditing={handleSend}
            blurOnSubmit={false}
          />
          <Pressable
            onPress={handleSend}
            disabled={sendDisabled}
            accessibilityRole="button"
            accessibilityLabel="Enviar"
            accessibilityState={{ disabled: sendDisabled }}
            style={[styles.sendButton, { backgroundColor: sendDisabled ? colors.surfaceMuted : colors.primary }]}
          >
            <Ionicons name="send" size={18} color={sendDisabled ? colors.inkFaint : colors.white} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <Toast visible={toastMessage !== null} message={toastMessage ?? ''} bottomOffset={INPUT_BAR_HEIGHT} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  listContent: { padding: spacing.xl, paddingBottom: spacing.lg },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  iconButton: {
    width: minTapSize - 8,
    height: minTapSize - 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minHeight: minTapSize - 8,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.ink,
    fontSize: 15,
  },
  sendButton: {
    width: minTapSize - 8,
    height: minTapSize - 8,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
