import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/lib/theme/colors';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

export function PremiumBanner({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.root}>
      <View style={styles.iconBadge}>
        <Ionicons name="star" size={20} color={colors.white} />
      </View>
      <View style={styles.textWrap}>
        <Text variant="label" color={colors.white}>
          Pasate a Premium
        </Text>
        <Text variant="caption" color={colors.primarySoft}>
          IA sin límites, planificación semanal y más.
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.white} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: { flex: 1, gap: 2 },
});
