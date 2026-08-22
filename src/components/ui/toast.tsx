import { useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/lib/theme/colors';
import { radii, spacing, shadow } from '@/lib/theme/tokens';
import { Text } from './text';

interface ToastProps {
  visible: boolean;
  message: string;
  icon?: keyof typeof Ionicons.glyphMap;
  /** Extra offset above the safe-area bottom inset, e.g. to clear a fixed CTA bar. */
  bottomOffset?: number;
}

/**
 * Floating, auto-positioned confirmation banner. The caller owns visibility
 * and auto-hide timing (e.g. a setTimeout that flips `visible` back to false)
 * — this component only handles presentation.
 */
export function Toast({ visible, message, icon = 'checkmark-circle', bottomOffset = 0 }: ToastProps) {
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

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.root, { opacity, bottom: insets.bottom + spacing.lg + bottomOffset }]}
    >
      <Ionicons name={icon} size={20} color={colors.white} style={styles.icon} />
      <Text variant="label" color={colors.white} style={styles.message}>
        {message}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.ink,
    borderRadius: radii.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    ...shadow.floating,
  },
  icon: { marginRight: spacing.sm },
  message: { flex: 1 },
});
