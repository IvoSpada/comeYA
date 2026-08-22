import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { colors } from '@/lib/theme/colors';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

export function TypingIndicator() {
  return (
    <View style={styles.root}>
      <ActivityIndicator size="small" color={colors.inkMuted} />
      <Text variant="caption" color={colors.inkMuted}>
        Escribiendo receta...
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
});
