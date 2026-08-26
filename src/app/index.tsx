import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '@/lib/auth/auth-context';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';

/**
 * Auth gate: sin token → /(auth); con token → /(tabs), salvo que la persona se
 * haya registrado recién y le falte el tutorial, que va primero.
 */
export default function AuthGate() {
  const colors = useColors();
  const styles = useStyles();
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

const useStyles = makeStyles((c) => ({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.background },
}));
