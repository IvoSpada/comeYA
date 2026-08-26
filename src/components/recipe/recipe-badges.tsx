import { memo } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { RecipeComplexity } from '@/lib/recipes/types';
import { getComplexityLabel, getComplexityStyle } from '@/lib/theme/palettes';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

export { getComplexityLabel };

type Size = 'sm' | 'md';

/**
 * Alto exacto de un pill `sm`: caption (lineHeight 16) + 3 de padding arriba y
 * abajo. La grilla del catálogo lo usa para calcular la altura de la card sin
 * medirla — ver `GRID_CARD_BODY_HEIGHT` en recipe-card.
 */
export const PILL_SM_HEIGHT = 22;

interface BadgeProps {
  size?: Size;
}

function PillComponent({
  size = 'md',
  fg,
  bg,
  icon,
  label,
}: BadgeProps & { fg: string; bg: string; icon: keyof typeof Ionicons.glyphMap; label: string }) {
  const styles = useStyles();
  return (
    <View style={[styles.pill, size === 'sm' ? styles.pillSm : styles.pillMd, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={size === 'sm' ? 12 : 14} color={fg} style={styles.icon} />
      {/* numberOfLines fija el alto del pill: en una grilla angosta el texto se
          recorta en vez de saltar a una segunda línea y descuadrar la card. */}
      <Text variant="caption" color={fg} weight="600" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const Pill = memo(PillComponent);

export const ComplexityBadge = memo(function ComplexityBadge({
  complexity,
  size,
}: BadgeProps & { complexity: RecipeComplexity }) {
  const colors = useColors();
  const style = getComplexityStyle(complexity, colors);
  return <Pill size={size} fg={style.fg} bg={style.bg} icon="speedometer-outline" label={style.label} />;
});

export const TimeBadge = memo(function TimeBadge({ minutes, size }: BadgeProps & { minutes: number }) {
  const colors = useColors();
  return <Pill size={size} fg={colors.inkMuted} bg={colors.surfaceMuted} icon="time-outline" label={`${minutes} min`} />;
});

export const ToolBadge = memo(function ToolBadge({ tool, size }: BadgeProps & { tool: string }) {
  const colors = useColors();
  return <Pill size={size} fg={colors.inkMuted} bg={colors.surfaceMuted} icon="construct-outline" label={tool} />;
});

export const CalorieBadge = memo(function CalorieBadge({ calories, size }: BadgeProps & { calories: number }) {
  const colors = useColors();
  return <Pill size={size} fg={colors.gold} bg={colors.goldSoft} icon="flame-outline" label={`${calories} kcal`} />;
});

const useStyles = makeStyles((c) => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
    // Se encoge antes que desbordar la card en una grilla de 2 columnas.
    flexShrink: 1,
  },
  pillMd: { paddingVertical: spacing.xs, paddingHorizontal: spacing.md },
  pillSm: { paddingVertical: 3, paddingHorizontal: spacing.sm },
  icon: { marginRight: 4 },
}));
