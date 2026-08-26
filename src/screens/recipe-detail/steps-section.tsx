import { View } from 'react-native';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { SectionLabel } from '@/components/branding/section-label';

export function StepsSection({ steps }: { steps: string[] }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.root}>
      <SectionLabel>Preparación</SectionLabel>
      {steps.map((step, index) => (
        <View key={index} style={styles.row}>
          <View style={styles.numberBadge}>
            <Text variant="label" color={colors.onPrimary}>
              {index + 1}
            </Text>
          </View>
          <Text variant="body" style={styles.stepText}>
            {step}
          </Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { gap: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.md },
  numberBadge: {
    width: 26,
    height: 26,
    borderRadius: radii.pill,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { flex: 1, paddingTop: 2 },
}));
