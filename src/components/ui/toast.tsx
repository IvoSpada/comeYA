import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing, shadow } from '@/lib/theme/tokens';
import { Text } from './text';

interface ToastProps {
  visible: boolean;
  message: string;
  icon?: keyof typeof Ionicons.glyphMap;
  /** Extra offset above the safe-area bottom inset, e.g. to clear a fixed CTA bar. */
  bottomOffset?: number;
  /** When set the whole banner becomes tappable and shows a trailing affordance. */
  onPress?: () => void;
  /** Short trailing hint next to the chevron, e.g. "Ver". Only shown with onPress. */
  actionLabel?: string;
  /** Swaps the icon for a spinner — for work still in progress. */
  busy?: boolean;
}

/**
 * Floating confirmation banner. The caller owns visibility and auto-hide
 * timing — this component only handles presentation. When `onPress` is given
 * it becomes a real button (otherwise it stays pointer-transparent so it
 * never eats taps meant for the screen underneath).
 */
export function Toast({ visible, message, icon = 'checkmark-circle', bottomOffset = 0, onPress, actionLabel, busy }: ToastProps) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: visible ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [visible, opacity]);

  if (!visible) return null;

  const content = (
    <>
      {busy ? (
        <ActivityIndicator color={colors.onPrimary} style={styles.icon} />
      ) : (
        <Ionicons name={icon} size={20} color={colors.onPrimary} style={styles.icon} />
      )}
      <Text variant="label" color={colors.onPrimary} style={styles.message}>
        {message}
      </Text>
      {onPress ? (
        <View style={styles.action}>
          {actionLabel ? (
            <Text variant="label" color={colors.onPrimary}>
              {actionLabel}
            </Text>
          ) : null}
          <Ionicons name="chevron-forward" size={16} color={colors.onPrimary} />
        </View>
      ) : null}
    </>
  );

  return (
    <Animated.View
      pointerEvents={onPress ? 'box-none' : 'none'}
      style={[styles.wrap, { opacity, bottom: insets.bottom + spacing.lg + bottomOffset }]}
    >
      {onPress ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={actionLabel ? `${message}. ${actionLabel}` : message}
          style={({ pressed }) => [styles.banner, pressed && styles.bannerPressed]}
        >
          {content}
        </Pressable>
      ) : (
        <View style={styles.banner}>{content}</View>
      )}
    </Animated.View>
  );
}

const useStyles = makeStyles((c) => ({
  wrap: { position: 'absolute', left: spacing.xl, right: spacing.xl },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.ink,
    borderRadius: radii.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    ...shadow.floating,
  },
  bannerPressed: { opacity: 0.9 },
  icon: { marginRight: spacing.sm },
  message: { flex: 1 },
  action: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginLeft: spacing.sm },
}));
