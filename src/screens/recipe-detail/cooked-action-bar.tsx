import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/lib/theme/colors';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';

interface CookedActionBarProps {
  onPress: () => void;
  loading?: boolean;
  /** Already recorded in meal_history for today — the CTA turns into a "repeat?" prompt. */
  eatenToday?: boolean;
  timesToday?: number;
}

/** Fixed bottom CTA, always reachable regardless of scroll position. */
export function CookedActionBar({ onPress, loading, eatenToday = false, timesToday = 0 }: CookedActionBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom + spacing.md }]}>
      {eatenToday ? (
        <View style={styles.note}>
          <Ionicons name="checkmark-circle" size={16} color={colors.accent} />
          <Text variant="label" color={colors.accent} style={styles.noteText}>
            Ya comiste esto hoy{timesToday > 1 ? ` · ${timesToday} veces` : ''}
          </Text>
        </View>
      ) : null}
      <Button
        label={eatenToday ? '¿Querés repetir?' : 'Marcar como cocinado hoy'}
        icon={eatenToday ? 'repeat-outline' : 'checkmark-done-outline'}
        variant={eatenToday ? 'success' : 'primary'}
        fullWidth
        size="lg"
        onPress={onPress}
        loading={loading}
      />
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
    gap: spacing.sm,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'stretch',
    backgroundColor: colors.accentSoft,
    borderRadius: radii.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  noteText: { flex: 1 },
});
