import { StyleSheet } from 'react-native';
import { colors } from '@/lib/theme/colors';
import { spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

interface SectionLabelProps {
  children: string;
}

/** Small uppercase group heading, shared across screens for filter/section groups. */
export function SectionLabel({ children }: SectionLabelProps) {
  return (
    <Text variant="caption" color={colors.inkMuted} weight="700" style={styles.root}>
      {children.toUpperCase()}
    </Text>
  );
}

const styles = StyleSheet.create({
  root: { letterSpacing: 0.6, marginBottom: spacing.sm },
});
