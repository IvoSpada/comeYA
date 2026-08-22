import { useState } from 'react';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useAuth } from '@/lib/auth/auth-context';
import { DEFAULT_EQUIPMENT } from '@/lib/constants/equipment-defaults';
import { Screen } from '@/components/ui/screen';
import { Button } from '@/components/ui/button';
import { SectionLabel } from '@/components/branding/section-label';
import { spacing } from '@/lib/theme/tokens';
import { UserHeaderCard } from './user-header-card';
import { PremiumBanner } from './premium-banner';
import { EquipmentList } from './equipment-list';

export function Perfil() {
  const { user, logout } = useAuth();
  const [equipment, setEquipment] = useState<string[]>(DEFAULT_EQUIPMENT);
  const [loggingOut, setLoggingOut] = useState(false);

  if (!user) return null;

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <UserHeaderCard user={user} />

        {user.plan !== 'premium' ? <PremiumBanner onPress={() => router.push('/premium')} /> : null}

        <View style={styles.section}>
          <SectionLabel>Preferencias de cocina</SectionLabel>
          <EquipmentList
            items={equipment}
            onAdd={(item) => setEquipment((current) => [...current, item])}
            onRemove={(item) => setEquipment((current) => current.filter((existing) => existing !== item))}
          />
        </View>

        <Button label="Cerrar sesión" variant="danger" fullWidth onPress={handleLogout} loading={loggingOut} icon="log-out-outline" />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, paddingBottom: spacing['4xl'], gap: spacing.xl },
  section: { gap: spacing.md },
});
