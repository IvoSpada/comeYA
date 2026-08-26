import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { loadGoogleIdentityScript } from '@/lib/auth/google-signin';
import { getGoogleClientId } from '@/lib/auth/google-client-id';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

interface GoogleSignInButtonProps {
  onIdToken: (idToken: string) => Promise<void> | void;
  disabled?: boolean;
}

/** Web variant: renders Google's own Identity Services button into this container. */
export function GoogleSignInButton({ onIdToken, disabled }: GoogleSignInButtonProps) {
  const colors = useColors();
  const styles = useStyles();
  const containerRef = useRef<View>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        await loadGoogleIdentityScript();
        if (cancelled || !window.google) return;

        window.google.accounts.id.initialize({
          client_id: getGoogleClientId(),
          callback: async (response) => {
            try {
              setError(null);
              await onIdToken(response.credential);
            } catch (err) {
              setError(err instanceof Error ? err.message : 'No pudimos iniciar sesión.');
            }
          },
        });

        const node = containerRef.current as unknown as HTMLElement | null;
        if (node) {
          window.google.accounts.id.renderButton(node, {
            type: 'standard',
            theme: 'outline',
            size: 'large',
            width: 320,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'No pudimos cargar el botón de Google.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={disabled ? styles.disabled : undefined}>
      <View ref={containerRef} />
      {error ? (
        <Text variant="caption" color={colors.danger} style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  disabled: { opacity: 0.5 },
  error: { marginTop: spacing.sm },
}));
