/**
 * Web variant: Google Identity Services (GIS) is script- and callback-based,
 * not an imperative signIn() call — the actual sign-in happens when the user
 * clicks Google's own rendered button (see components/auth/google-sign-in-
 * button.web.tsx). `signInWithGoogle` exists only so this module's shape
 * matches the native file; it's never called on web.
 */

export async function signInWithGoogle(): Promise<string> {
  throw new Error('En web, iniciá sesión con el botón de Google.');
}

export async function signOutOfGoogle(): Promise<void> {
  // GIS doesn't require an explicit sign-out call; clearing the app session
  // (see lib/storage/secure-session.ts) is sufficient.
}

let scriptPromise: Promise<void> | null = null;

export function loadGoogleIdentityScript(): Promise<void> {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    if (document.getElementById('google-identity-script')) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.id = 'google-identity-script';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('No pudimos cargar el botón de Google.'));
    document.head.appendChild(script);
  });
  return scriptPromise;
}
