import { ActivityIndicator, View } from 'react-native';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

export function TypingIndicator() {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.root}>
      <ActivityIndicator size="small" color={colors.inkMuted} />
      <Text variant="caption" color={colors.inkMuted}>
        Escribiendo receta...
      </Text>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'flex-start',
    backgroundColor: c.surfaceMuted,
    borderRadius: radii.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
}));
