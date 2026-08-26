import { useRef, useState } from 'react';
import { router } from 'expo-router';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { saveChatRecipe, sendChatMessage, type ChatHistoryTurn, type SuggestedRecipe } from '@/lib/api/chat';
import { cacheRecipe } from '@/lib/recipes/recipe-cache';
import { invalidateCatalog } from '@/hooks/use-catalog';
import { useCooldown } from '@/hooks/use-cooldown';
import { ApiError } from '@/lib/api/client';
import { useFavorites } from '@/lib/favorites/favorites-store';
import { useToast } from '@/lib/ui/toast-context';
import type { Recipe } from '@/lib/recipes/types';
import { CHAT_OPENING_MESSAGE } from '@/lib/chat/mock-replies';
import { Screen } from '@/components/ui/screen';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing, minTapSize } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { MessageBubble, type ChatMessage } from './message-bubble';
import { type SuggestionSaveState } from './suggestion-card';
import { TypingIndicator } from './typing-indicator';

let messageIdSeq = 0;
function nextId(): string {
  messageIdSeq += 1;
  return `msg-${messageIdSeq}`;
}

const IDLE_SAVE_STATE: SuggestionSaveState = { status: 'idle' };
/** Clears the chat input bar so the toast floats above it instead of behind it. */
const TOAST_OFFSET_ABOVE_INPUT = 64;

export function Chat() {
  const colors = useColors();
  const styles = useStyles();
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: nextId(), role: 'assistant', text: CHAT_OPENING_MESSAGE }]);
  const [input, setInput] = useState('');
  const [isReplying, setIsReplying] = useState(false);
  /** Save progress for assistant-invented recipes, keyed by the message that carries them. */
  const [suggestionStates, setSuggestionStates] = useState<Record<string, SuggestionSaveState>>({});
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const { showToast } = useToast();
  const { isFavorite, isPending, toggle } = useFavorites();

  /**
   * El backend limita el chat por usuario (cuesta plata cada mensaje). Cuando
   * responde 429 dice cuántos segundos faltan: acá se muestran, en vez de
   * dejar a la persona tocando "enviar" para comerse otro rechazo.
   */
  const cooldown = useCooldown();

  const scrollToEnd = () => requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));

  const handleSend = async () => {
    const text = input.trim();
    if (!text || isReplying || cooldown.active) return;

    // Snapshot BEFORE pushing the new user message — this is exactly the prior
    // turns the backend needs as context; the new message goes separately.
    const history: ChatHistoryTurn[] = messages
      .filter((entry) => entry.role === 'user' || entry.role === 'assistant')
      .map((entry) => ({ role: entry.role, text: entry.text }));

    // Se guarda el id para poder sacar la burbuja si el backend rechaza por
    // tope de uso: en ese caso el mensaje nunca llegó a enviarse.
    const userMessageId = nextId();
    setMessages((current) => [...current, { id: userMessageId, role: 'user', text }]);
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
      // Un 429 no es un error de la conversación: es "esperá". Se arranca la
      // cuenta regresiva y el mensaje ya dice cuánto, así que no se repite.
      if (err instanceof ApiError && err.isRateLimited) {
        cooldown.start(err.retryAfter ?? 30);
        // El mensaje no llegó a enviarse: se saca la burbuja y el texto vuelve
        // al input, para que no haya que reescribirlo ni quede en el historial
        // un turno que el asistente nunca vio.
        setMessages((current) => current.filter((entry) => entry.id !== userMessageId));
        setInput(text);
      }
      const message = err instanceof Error ? err.message : 'No pudimos conectarnos. Probá de nuevo en un rato.';
      setMessages((current) => [...current, { id: nextId(), role: 'assistant', text: message }]);
    } finally {
      setIsReplying(false);
      scrollToEnd();
    }
  };

  const handleToggleFavorite = async (recipe: Recipe) => {
    try {
      const nowFavorite = await toggle(recipe);
      showToast({
        message: nowFavorite ? 'Agregada a favoritas' : 'Quitada de favoritas',
        icon: nowFavorite ? 'heart' : 'heart-dislike-outline',
        actionLabel: nowFavorite ? 'Ver' : undefined,
        onPress: nowFavorite ? () => router.push(`/recipe/${recipe.id}`) : undefined,
        bottomOffset: TOAST_OFFSET_ABOVE_INPUT,
        duration: 2200,
      });
    } catch (error) {
      showToast({
        message: error instanceof Error ? error.message : 'No pudimos actualizar favoritos.',
        icon: 'alert-circle',
        bottomOffset: TOAST_OFFSET_ABOVE_INPUT,
      });
    }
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
      showToast({
        message: `Guardada: ${saved.title}`,
        icon: 'sparkles',
        actionLabel: 'Ver',
        onPress: () => router.push(`/recipe/${saved.id}`),
        bottomOffset: TOAST_OFFSET_ABOVE_INPUT,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No pudimos guardar la receta.';
      setSuggestionStates((states) => ({ ...states, [messageId]: { status: 'error', message } }));
    }
  };

  const sendDisabled = input.trim().length === 0 || isReplying || cooldown.active;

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
              isFavorite={Boolean(item.recipe && isFavorite(item.recipe.id))}
              favoritePending={Boolean(item.recipe && isPending(item.recipe.id))}
              onToggleFavorite={handleToggleFavorite}
              suggestionState={suggestionStates[item.id] ?? IDLE_SAVE_STATE}
              onSaveSuggestion={() => item.suggestion && handleSaveSuggestion(item.id, item.suggestion)}
            />
          )}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          ListFooterComponent={isReplying ? <TypingIndicator /> : null}
          onContentSizeChange={scrollToEnd}
        />

        {cooldown.active ? (
          <View style={styles.cooldownRow}>
            <Ionicons name="hourglass-outline" size={14} color={colors.inkMuted} />
            <Text variant="caption" color={colors.inkMuted}>
              Podés escribir de nuevo en {cooldown.secondsLeft}s
            </Text>
          </View>
        ) : null}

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
            <Ionicons name="send" size={18} color={sendDisabled ? colors.inkFaint : colors.onPrimary} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  cooldownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingBottom: spacing.xs,
  },
  flex: { flex: 1 },
  listContent: { padding: spacing.xl, paddingBottom: spacing.lg },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: c.border,
    backgroundColor: c.surface,
  },
  iconButton: {
    width: minTapSize - 8,
    height: minTapSize - 8,
    borderRadius: radii.pill,
    backgroundColor: c.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minHeight: minTapSize - 8,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: c.ink,
    fontSize: 15,
  },
  sendButton: {
    width: minTapSize - 8,
    height: minTapSize - 8,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
