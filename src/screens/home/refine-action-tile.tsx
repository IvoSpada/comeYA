import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/lib/theme/colors';
import { radii, spacing, minTapSize } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { PressScale } from './press-scale';

interface RefineActionTileProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

export function RefineActionTile({ icon, label, onPress, disabled }: RefineActionTileProps) {
  return (
    <PressScale onPress={onPress} disabled={disabled} style={styles.wrapper}>
      <View style={[styles.root, disabled && styles.disabled]}>
        <Ionicons name={icon} size={20} color={colors.primary} />
        <Text variant="caption" weight="600" align="center" style={styles.label}>
          {label}
        </Text>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  wrapper: { flexBasis: '48%' },
  root: {
    minHeight: minTapSize + 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    gap: spacing.xs,
  },
  disabled: { opacity: 0.5 },
  label: { maxWidth: 130 },
});
