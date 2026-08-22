import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { AppLogo } from '@/components/branding/app-logo';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import { useAuth } from '@/lib/auth/auth-context';
import { colors } from '@/lib/theme/colors';
import { spacing } from '@/lib/theme/tokens';

export function Login() {
  const { signInWithIdToken } = useAuth();

  const handleIdToken = async (idToken: string) => {
    await signInWithIdToken(idToken);
    router.replace('/(tabs)');
  };

  return (
    <Screen edges={['top', 'bottom']} style={styles.root}>
      <View style={styles.content}>
        <AppLogo size={72} />
        <Text variant="display" align="center" style={styles.title}>
          Bienvenido a comeYA
        </Text>
        <Text variant="body" color={colors.inkMuted} align="center" style={styles.subtitle}>
          Contanos qué tenés ganas de comer y te ayudamos a decidirlo en un minuto.
        </Text>
      </View>
      <View style={styles.footer}>
        <GoogleSignInButton onIdToken={handleIdToken} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { justifyContent: 'space-between', padding: spacing['3xl'] },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: spacing.xl },
  subtitle: { maxWidth: 320, marginTop: spacing.sm },
  footer: { paddingBottom: spacing.xl },
});
