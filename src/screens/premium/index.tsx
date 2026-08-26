import { useState } from 'react';
import { router } from 'expo-router';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth/auth-context';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing } from '@/lib/theme/tokens';

const BENEFITS = [
  'IA sin límites para pedir recomendaciones',
  'Planificación semanal de comidas',
  'Lista de compras automática',
  'Historial extendido de recetas cocinadas',
  'Prioridad al importar reels y videos',
  'Reconocimiento de alacena por foto',
  'Hasta 5 perfiles familiares',
];

const SUBSCRIBE_DELAY_MS = 1200;

export function Premium() {
  const colors = useColors();
  const styles = useStyles();
  const { updatePlan } = useAuth();
  const [subscribing, setSubscribing] = useState(false);

  const handleSubscribe = () => {
    setSubscribing(true);
    setTimeout(async () => {
      await updatePlan('premium');
      setSubscribing(false);
      Alert.alert('¡Suscripción simulada!', 'Tu cuenta ha sido actualizada a Premium.', [
        { text: 'Entendido', onPress: () => router.back() },
      ]);
    }, SUBSCRIBE_DELAY_MS);
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Volver" style={styles.backButton}>
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text variant="subtitle">comeYA Premium</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.heroBadge}>
            <Ionicons name="star" size={26} color={colors.onPrimary} />
          </View>
          <Text variant="title" align="center">
            Cociná sin límites
          </Text>
        </View>

        <Card variant="flat" padding="lg">
          {BENEFITS.map((benefit, index) => (
            <View key={benefit} style={[styles.benefitRow, index === BENEFITS.length - 1 && styles.lastRow]}>
              <Ionicons name="checkmark-circle" size={18} color={colors.accent} />
              <Text variant="body" style={styles.benefitText}>
                {benefit}
              </Text>
            </View>
          ))}
        </Card>

        <Card variant="raised" padding="lg" style={styles.priceCard}>
          <Text variant="display" align="center">
            $3.999 <Text variant="body" color={colors.inkMuted}>/ mes</Text>
          </Text>
          <Text variant="caption" color={colors.inkMuted} align="center">
            Sin permanencia mínima.
          </Text>
        </Card>

        <Button label="Suscribirme" size="lg" fullWidth loading={subscribing} onPress={handleSubscribe} icon={subscribing ? undefined : 'star-outline'} />
      </ScrollView>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.xl, gap: spacing.xl, paddingBottom: spacing['4xl'] },
  hero: { alignItems: 'center', gap: spacing.md },
  heroBadge: {
    width: 56,
    height: 56,
    borderRadius: radii.pill,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  lastRow: { borderBottomWidth: 0 },
  benefitText: { flex: 1 },
  priceCard: { alignItems: 'center', gap: spacing.xs },
}));
