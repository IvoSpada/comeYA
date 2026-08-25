import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuth } from '@/lib/auth/auth-context';
import { colors } from '@/lib/theme/colors';

/**
 * Auth gate: sin token → /(auth); con token → /(tabs), salvo que la persona se
 * haya registrado recién y le falte el tutorial, que va primero.
 */
export default function AuthGate() {
  const { status, onboardingPending } = useAuth();

  if (status === 'loading') {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (status !== 'signed-in') return <Redirect href="/(auth)" />;
  return <Redirect href={onboardingPending ? '/onboarding' : '/(tabs)'} />;
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
});
