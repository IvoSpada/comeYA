import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from './text';

interface EmptyStateProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description?: string;
  children?: ReactNode;
}

export function EmptyState({ icon, title, description, children }: EmptyStateProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.root}>
      <View style={styles.iconBadge}>
        <Ionicons name={icon} size={28} color={colors.inkFaint} />
      </View>
      <Text variant="subtitle" align="center" style={styles.title}>
        {title}
      </Text>
      {description ? (
        <Text variant="body" color={colors.inkMuted} align="center" style={styles.description}>
          {description}
        </Text>
      ) : null}
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing['3xl'],
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: c.border,
    borderRadius: radii.lg,
  },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: radii.pill,
    backgroundColor: c.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: { marginBottom: spacing.xs },
  description: { maxWidth: 280 },
  actions: { marginTop: spacing.lg },
}));
