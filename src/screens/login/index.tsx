import { View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { AppLogo } from '@/components/branding/app-logo';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import { useAuth } from '@/lib/auth/auth-context';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { spacing } from '@/lib/theme/tokens';

export function Login() {
  const colors = useColors();
  const styles = useStyles();
  const { signInWithIdToken } = useAuth();

  const handleIdToken = async (idToken: string) => {
    const { onboardingPending } = await signInWithIdToken(idToken);
    // Destino explícito, no `/`: con los grupos de expo-router hay tres rutas
    // que resuelven a `/` (esta misma, la raíz y las tabs), así que mandar a
    // `/` desde acá deja a la persona parada en el login. El gate de `/` sigue
    // existiendo para el arranque en frío (ver src/app/index.tsx).
    router.replace(onboardingPending ? '/onboarding' : '/(tabs)');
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

const useStyles = makeStyles((c) => ({
  root: { justifyContent: 'space-between', padding: spacing['3xl'] },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: spacing.xl },
  subtitle: { maxWidth: 320, marginTop: spacing.sm },
  footer: { paddingBottom: spacing.xl },
}));
