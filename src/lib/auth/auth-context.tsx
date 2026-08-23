import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from '../recipes/types';
import { authenticateWithGoogle, fetchCurrentUser } from '../api/auth';
import { clearSession, getSession, setSession, updateStoredUser } from '../storage/secure-session';
import { resetFavorites } from '../favorites/favorites-store';
import { signOutOfGoogle } from './google-signin';

type AuthStatus = 'loading' | 'signed-out' | 'signed-in';

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  token: string | null;
  /** Set when the most recent signInWithIdToken attempt failed; screens can show it inline. */
  error: string | null;
  signInWithIdToken: (idToken: string) => Promise<void>;
  logout: () => Promise<void>;
  updatePlan: (plan: User['plan']) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const session = await getSession();
      if (!session) {
        setStatus('signed-out');
        return;
      }
      setToken(session.token);
      setUser(session.user);
      setStatus('signed-in');

      // Best-effort revalidation via GET /auth/me. Never blocks boot and
      // never signs the user out just because the backend is unreachable —
      // the cached user is trusted for the session either way.
      try {
        const freshUser = await fetchCurrentUser(session.token);
        setUser(freshUser);
        await setSession(session.token, freshUser);
      } catch {
        // backend unreachable or /auth/me failed — keep the cached user
      }
    })();
  }, []);

  const signInWithIdToken = useCallback(async (idToken: string) => {
    setError(null);
    try {
      const { token: appToken, user: appUser } = await authenticateWithGoogle(idToken);
      await setSession(appToken, appUser);
      setToken(appToken);
      setUser(appUser);
      setStatus('signed-in');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No pudimos iniciar sesión.';
      setError(message);
      throw err;
    }
  }, []);

  const logout = useCallback(async () => {
    await Promise.all([clearSession(), signOutOfGoogle()]);
    // Favourites are cached per session — drop them so the next account that
    // signs in on this device never inherits the previous user's.
    resetFavorites();
    setToken(null);
    setUser(null);
    setStatus('signed-out');
  }, []);

  const updatePlan = useCallback(async (plan: User['plan']) => {
    const nextUser = await updateStoredUser({ plan });
    if (nextUser) setUser(nextUser);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, token, error, signInWithIdToken, logout, updatePlan }),
    [status, user, token, error, signInWithIdToken, logout, updatePlan]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
