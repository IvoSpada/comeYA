import { ActivityIndicator, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/components/ui/text';
import type { ImportStageInfo } from '@/lib/import/stages';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing } from '@/lib/theme/tokens';

export type StageState = 'done' | 'active' | 'pending';

const BUBBLE_SIZE = 34;

interface StageRowProps {
  info: ImportStageInfo;
  state: StageState;
  /** Línea que cambia sola dentro del paso activo (peso del video, reintento…). */
  detail?: string | null;
  /** El último no dibuja la línea hacia abajo: no hay a dónde ir. */
  isLast?: boolean;
}

/**
 * Un paso del import. Los tres estados se distinguen por color Y por ícono
 * (tilde, spinner, punto), no sólo por color: en modo oscuro y a contraluz la
 * diferencia de color sola no alcanza.
 */
export function StageRow({ info, state, detail, isLast = false }: StageRowProps) {
  const colors = useColors();
  const styles = useStyles();

  const tint = state === 'done' ? colors.accent : state === 'active' ? colors.primary : colors.inkFaint;
  const bubbleStyle =
    state === 'done' ? styles.bubbleDone : state === 'active' ? styles.bubbleActive : styles.bubblePending;

  return (
    <View style={styles.row}>
      {/* La línea va detrás de la burbuja, que es opaca: así se ve continua
          entre pasos sin que ningún elemento se superponga al ícono. */}
      <View style={styles.rail}>
        {!isLast ? (
          <View style={[styles.railLine, state === 'done' ? styles.railLineDone : null]} />
        ) : null}
        <View style={[styles.bubble, bubbleStyle]}>
          {state === 'active' ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Ionicons
              name={state === 'done' ? 'checkmark' : info.icon}
              size={state === 'done' ? 18 : 16}
              color={tint}
            />
          )}
        </View>
      </View>

      <View style={styles.body}>
        <Text variant="label" color={state === 'pending' ? colors.inkFaint : colors.ink}>
          {info.title}
        </Text>
        <Text variant="caption" color={colors.inkMuted} style={styles.description}>
          {info.description}
        </Text>
        {state === 'active' && detail ? (
          <Text variant="caption" color={colors.primary} weight="700" style={styles.detail}>
            {detail}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  row: { flexDirection: 'row', paddingBottom: spacing.xl },
  rail: { width: BUBBLE_SIZE, alignItems: 'center' },
  railLine: {
    position: 'absolute',
    top: BUBBLE_SIZE,
    bottom: -spacing.xs,
    width: 2,
    borderRadius: 1,
    backgroundColor: c.border,
  },
  railLineDone: { backgroundColor: c.accentSoft },
  bubble: {
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  bubbleDone: { backgroundColor: c.accentSoft, borderColor: c.accentSoft },
  bubbleActive: { backgroundColor: c.primarySoft, borderColor: c.primary },
  bubblePending: { backgroundColor: c.surface, borderColor: c.border },
  body: { flex: 1, paddingLeft: spacing.md, paddingTop: spacing.xs },
  description: { marginTop: 2 },
  detail: { marginTop: spacing.xs },
}));
