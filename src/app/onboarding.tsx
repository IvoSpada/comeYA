import { Redirect, router } from 'expo-router';
import { Onboarding } from '@/screens/onboarding';
import { useAuth } from '@/lib/auth/auth-context';

export default function OnboardingRoute() {
  const { status, finishOnboarding } = useAuth();

  // Sin sesión no hay a quién darle la bienvenida (y en web la URL se puede
  // escribir a mano): el gate de `/` decide a dónde va cada estado.
  if (status !== 'signed-in') return <Redirect href="/" />;

  const handleFinish = async () => {
    await finishOnboarding();
    // `replace` y no `push`: el tutorial no es un "atrás" desde las tabs.
    router.replace('/(tabs)');
  };

  return <Onboarding onFinish={handleFinish} />;
}
