import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { RecipeComplexity } from '@/lib/recipes/types';
import { colors, getComplexityStyle, getComplexityLabel } from '@/lib/theme/colors';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

export { getComplexityLabel };

type Size = 'sm' | 'md';

interface BadgeProps {
  size?: Size;
}

function Pill({
  size = 'md',
  fg,
  bg,
  icon,
  label,
}: BadgeProps & { fg: string; bg: string; icon: keyof typeof Ionicons.glyphMap; label: string }) {
  return (
    <View style={[styles.pill, size === 'sm' ? styles.pillSm : styles.pillMd, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={size === 'sm' ? 12 : 14} color={fg} style={styles.icon} />
      <Text variant="caption" color={fg} weight="600">
        {label}
      </Text>
    </View>
  );
}

export function ComplexityBadge({ complexity, size }: BadgeProps & { complexity: RecipeComplexity }) {
  const style = getComplexityStyle(complexity);
  return <Pill size={size} fg={style.fg} bg={style.bg} icon="speedometer-outline" label={style.label} />;
}

export function TimeBadge({ minutes, size }: BadgeProps & { minutes: number }) {
  return <Pill size={size} fg={colors.inkMuted} bg={colors.surfaceMuted} icon="time-outline" label={`${minutes} min`} />;
}

export function ToolBadge({ tool, size }: BadgeProps & { tool: string }) {
  return <Pill size={size} fg={colors.inkMuted} bg={colors.surfaceMuted} icon="construct-outline" label={tool} />;
}

export function CalorieBadge({ calories, size }: BadgeProps & { calories: number }) {
  return <Pill size={size} fg={colors.gold} bg={colors.goldSoft} icon="flame-outline" label={`${calories} kcal`} />;
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
  },
  pillMd: { paddingVertical: spacing.xs, paddingHorizontal: spacing.md },
  pillSm: { paddingVertical: 3, paddingHorizontal: spacing.sm },
  icon: { marginRight: 4 },
});
