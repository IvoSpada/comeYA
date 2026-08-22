import { StyleSheet, View } from 'react-native';
import { colors } from '@/lib/theme/colors';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { SectionLabel } from '@/components/branding/section-label';

export function StepsSection({ steps }: { steps: string[] }) {
  return (
    <View style={styles.root}>
      <SectionLabel>Preparación</SectionLabel>
      {steps.map((step, index) => (
        <View key={index} style={styles.row}>
          <View style={styles.numberBadge}>
            <Text variant="label" color={colors.white}>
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

const styles = StyleSheet.create({
  root: { gap: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.md },
  numberBadge: {
    width: 26,
    height: 26,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { flex: 1, paddingTop: 2 },
});
