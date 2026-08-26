import { memo } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { minTapSize, radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

interface PaginationProps {
  /** página actual, empezando en 1 */
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  /** deshabilita todo mientras se carga la página pedida */
  busy?: boolean;
}

interface StepProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  disabled: boolean;
  onPress: () => void;
}

function Step({ icon, label, disabled, onPress }: StepProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.step, disabled ? styles.stepDisabled : null, pressed && !disabled ? styles.stepPressed : null]}
    >
      <Ionicons name={icon} size={20} color={disabled ? colors.inkFaint : colors.ink} />
    </Pressable>
  );
}

/**
 * Navegación por páginas para listados largos.
 *
 * Reemplaza al scroll infinito en el catálogo: con ~12.675 recetas, saber en
 * qué página estás y poder volver a la anterior es más manejable que un scroll
 * que no termina nunca. Los saltos al principio y al final aparecen sólo
 * cuando hay más de dos páginas, para no llenar la barra de botones inertes.
 */
function PaginationComponent({ page, totalPages, onChange, busy = false }: PaginationProps) {
  const colors = useColors();
  const styles = useStyles();
  if (totalPages <= 1) return null;

  const atFirst = page <= 1;
  const atLast = page >= totalPages;
  const showJumps = totalPages > 2;

  return (
    <View style={styles.root}>
      {showJumps ? (
        <Step icon="play-skip-back" label="Primera página" disabled={atFirst || busy} onPress={() => onChange(1)} />
      ) : null}
      <Step icon="chevron-back" label="Página anterior" disabled={atFirst || busy} onPress={() => onChange(page - 1)} />

      <View style={styles.indicator}>
        <Text variant="label" color={colors.ink}>
          {page}
        </Text>
        <Text variant="caption" color={colors.inkMuted}>
          de {totalPages}
        </Text>
      </View>

      <Step icon="chevron-forward" label="Página siguiente" disabled={atLast || busy} onPress={() => onChange(page + 1)} />
      {showJumps ? (
        <Step icon="play-skip-forward" label="Última página" disabled={atLast || busy} onPress={() => onChange(totalPages)} />
      ) : null}
    </View>
  );
}

export const Pagination = memo(PaginationComponent);

const useStyles = makeStyles((c) => ({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  step: {
    width: minTapSize,
    height: minTapSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  stepDisabled: { backgroundColor: c.background, borderColor: c.border, opacity: 0.5 },
  stepPressed: { backgroundColor: c.surfaceMuted },
  indicator: {
    minWidth: 76,
    height: minTapSize,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
}));
