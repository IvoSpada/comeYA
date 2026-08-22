import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/lib/theme/colors';
import { spacing } from '@/lib/theme/tokens';
import { Button } from '@/components/ui/button';

interface CookedActionBarProps {
  onPress: () => void;
  loading?: boolean;
}

/** Fixed bottom CTA, always reachable regardless of scroll position. */
export function CookedActionBar({ onPress, loading }: CookedActionBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { paddingBottom: insets.bottom + spacing.md }]}>
      <Button label="Marcar como cocinado hoy" icon="checkmark-done-outline" fullWidth size="lg" onPress={onPress} loading={loading} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
  },
});
