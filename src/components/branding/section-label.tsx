import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

interface SectionLabelProps {
  children: string;
}

/** Small uppercase group heading, shared across screens for filter/section groups. */
export function SectionLabel({ children }: SectionLabelProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Text variant="caption" color={colors.inkMuted} weight="700" style={styles.root}>
      {children.toUpperCase()}
    </Text>
  );
}

const useStyles = makeStyles((c) => ({
  root: { letterSpacing: 0.6, marginBottom: spacing.sm },
}));
