import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import type { User } from '@/lib/recipes/types';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { Card } from '@/components/ui/card';

export function UserHeaderCard({ user }: { user: User }) {
  const colors = useColors();
  const styles = useStyles();
  const isPremium = user.plan === 'premium';
  return (
    <Card variant="raised" padding="lg">
      <View style={styles.row}>
        <View style={styles.avatar}>
          {user.avatarUrl ? (
            <Image source={{ uri: user.avatarUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
          ) : (
            <Ionicons name="person" size={28} color={colors.inkFaint} />
          )}
        </View>
        <View style={styles.info}>
          <Text variant="subtitle" numberOfLines={1}>
            {user.name}
          </Text>
          <Text variant="caption" color={colors.inkMuted} numberOfLines={1}>
            {user.email}
          </Text>
          <View style={[styles.pill, { backgroundColor: isPremium ? colors.goldSoft : colors.surfaceMuted }]}>
            <Text variant="caption" color={isPremium ? colors.gold : colors.inkMuted} weight="700">
              {isPremium ? 'Plan Premium' : 'Plan Free'}
            </Text>
          </View>
        </View>
      </View>
    </Card>
  );
}

const useStyles = makeStyles((c) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: radii.pill,
    backgroundColor: c.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  info: { flex: 1, gap: spacing.xs },
  pill: { alignSelf: 'flex-start', borderRadius: radii.pill, paddingHorizontal: spacing.md, paddingVertical: 4, marginTop: spacing.xs },
}));
