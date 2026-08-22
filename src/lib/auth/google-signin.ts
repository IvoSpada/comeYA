import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { getGoogleClientId } from './google-client-id';

/**
 * Native (iOS/Android) default implementation. See google-signin.web.ts for
 * the Google Identity Services variant — both files export the same names
 * so every caller can import from the bare `./google-signin` specifier and
 * let the bundler pick the right platform file.
 */

let configured = false;

function ensureConfigured() {
  if (configured) return;
  GoogleSignin.configure({
    webClientId: getGoogleClientId(),
    scopes: ['profile', 'email'],
  });
  configured = true;
}

export async function signInWithGoogle(): Promise<string> {
  ensureConfigured();
  await GoogleSignin.hasPlayServices();
  const response = await GoogleSignin.signIn();
  const idToken = response.data?.idToken;
  if (!idToken) {
    throw new Error('No pudimos obtener tu identidad de Google.');
  }
  return idToken;
}

export async function signOutOfGoogle(): Promise<void> {
  try {
    await GoogleSignin.signOut();
  } catch {
    // best-effort — not fatal if the user was never signed in natively
  }
}

/**
 * Web-only concern; a no-op here so the shared import surface type-checks
 * identically on both platforms (TypeScript resolves imports of this module
 * against this bare file even when Metro bundles the .web.ts variant).
 */
export async function loadGoogleIdentityScript(): Promise<void> {}
