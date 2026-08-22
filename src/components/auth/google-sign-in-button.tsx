import { useState } from 'react';
import { Alert } from 'react-native';
import { Button } from '@/components/ui/button';
import { signInWithGoogle } from '@/lib/auth/google-signin';

interface GoogleSignInButtonProps {
  onIdToken: (idToken: string) => Promise<void> | void;
  disabled?: boolean;
}

/** Native (iOS/Android) default. See google-sign-in-button.web.tsx for the web variant. */
export function GoogleSignInButton({ onIdToken, disabled }: GoogleSignInButtonProps) {
  const [loading, setLoading] = useState(false);

  const handlePress = async () => {
    setLoading(true);
    try {
      const idToken = await signInWithGoogle();
      await onIdToken(idToken);
    } catch (error) {
      Alert.alert('No pudimos iniciar sesión', error instanceof Error ? error.message : 'Intentá de nuevo en un momento.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      label="Continuar con Google"
      onPress={handlePress}
      loading={loading}
      disabled={disabled}
      fullWidth
      size="lg"
      icon="logo-google"
    />
  );
}
