import { useRef, useState } from 'react';
import { router } from 'expo-router';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MOCK_RECIPES } from '@/lib/recipes/mock-catalog';
import { CHAT_OPENING_MESSAGE, CHAT_REPLY_DELAY_MS, CHAT_REPLY_MESSAGE } from '@/lib/chat/mock-replies';
import { Screen } from '@/components/ui/screen';
import { colors } from '@/lib/theme/colors';
import { radii, spacing, minTapSize } from '@/lib/theme/tokens';
import { MessageBubble, type ChatMessage } from './message-bubble';
import { TypingIndicator } from './typing-indicator';

let messageIdSeq = 0;
function nextId(): string {
  messageIdSeq += 1;
  return `msg-${messageIdSeq}`;
}

export function Chat() {
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: nextId(), role: 'assistant', text: CHAT_OPENING_MESSAGE }]);
  const [input, setInput] = useState('');
  const [isReplying, setIsReplying] = useState(false);
  const [savedRecipeIds, setSavedRecipeIds] = useState<string[]>([]);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const scrollToEnd = () => requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));

  const handleSend = () => {
    const text = input.trim();
    if (!text || isReplying) return;

    setMessages((current) => [...current, { id: nextId(), role: 'user', text }]);
    setInput('');
    setIsReplying(true);
    scrollToEnd();

    setTimeout(() => {
      setMessages((current) => [
        ...current,
        { id: nextId(), role: 'assistant', text: CHAT_REPLY_MESSAGE, recipe: MOCK_RECIPES[0] },
      ]);
      setIsReplying(false);
      scrollToEnd();
    }, CHAT_REPLY_DELAY_MS);
  };

  const toggleSaved = (recipeId: string) => {
    setSavedRecipeIds((current) => (current.includes(recipeId) ? current.filter((id) => id !== recipeId) : [...current, recipeId]));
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
            <MessageBubble message={item} isRecipeSaved={Boolean(item.recipe && savedRecipeIds.includes(item.recipe.id))} onToggleSave={toggleSaved} />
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
