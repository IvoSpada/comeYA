import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

export function PremiumBanner({ onPress }: { onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.root}>
      <View style={styles.iconBadge}>
        <Ionicons name="star" size={20} color={colors.onPrimary} />
      </View>
      <View style={styles.textWrap}>
        <Text variant="label" color={colors.onPrimary}>
          Pasate a Premium
        </Text>
        <Text variant="caption" color={colors.primarySoft}>
          IA sin límites, planificación semanal y más.
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.onPrimary} />
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: c.primary,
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
}));
