import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { colors } from '@/lib/theme/colors';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from './text';

interface LoadingStateProps {
  messages: string[];
  /** ms between rotating messages */
  intervalMs?: number;
}

/** Spinner + a rotating text message — used anywhere a multi-second wait needs to feel alive. */
export function LoadingState({ messages, intervalMs = 2200 }: LoadingStateProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (messages.length <= 1) return;
    const id = setInterval(() => {
      setIndex((current) => (current + 1) % messages.length);
    }, intervalMs);
    return () => clearInterval(id);
  }, [messages, intervalMs]);

  return (
    <View style={styles.root}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text variant="body" color={colors.inkMuted} align="center" style={styles.message}>
        {messages[index] ?? messages[0]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing['3xl'],
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
  },
  message: { marginTop: spacing.lg, maxWidth: 260 },
});
