import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { router } from 'expo-router';
import type { User } from '../recipes/types';
import { authenticateWithGoogle, fetchCurrentUser } from '../api/auth';
import { ApiError } from '../api/client';
import { clearSession, getSession, setSession, updateStoredUser } from '../storage/secure-session';
import { resetFavorites } from '../favorites/favorites-store';
import { resetCountryFilter } from '../filters/country-filter-store';
import { resetRecipeCache } from '../recipes/recipe-cache';
import { resetOwnRecipeCount } from '@/hooks/use-catalog';
import { resetSeenRecommendations } from '../recipes/seen-recommendations';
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

      // Revalidación best-effort vía GET /auth/me. No bloquea el arranque.
      try {
        const freshUser = await fetchCurrentUser(session.token);
        setUser(freshUser);
        await setSession(session.token, freshUser);
      } catch (err) {
        // Un 401 no es lo mismo que "no hay red": el backend contestó y dijo
        // que el token no sirve (expiró, o se rotó JWT_SECRET). Guardarlo no
        // arregla nada — la app queda con un token muerto, todo responde 401 y
        // la única salida es tocar "Cerrar sesión" a mano. Se limpia la sesión
        // y el gate manda al login.
        if (err instanceof ApiError && err.status === 401) {
          await clearSession();
          resetFavorites();
          resetCountryFilter();
          resetRecipeCache();
          resetOwnRecipeCount();
          resetSeenRecommendations();
          setToken(null);
          setUser(null);
          setStatus('signed-out');
          return;
        }
        // Cualquier otra cosa (backend caído, sin red) conserva el usuario
        // cacheado: no tiene sentido desloguear a alguien porque se cortó el wifi.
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
    // Everything cached per session gets dropped, so the next account that
    // signs in on this device never inherits the previous user's data. The
    // recipe cache matters most: it holds their imported recipes, and
    // `resolveRecipeById` serves straight from it without asking the backend.
    resetFavorites();
    resetCountryFilter();
    resetRecipeCache();
    resetOwnRecipeCount();
    resetSeenRecommendations();
    setToken(null);
    setUser(null);
    setStatus('signed-out');

    // Volver a la raíz. El gate de `/` es el que decide a dónde va cada estado
    // (ver src/app/index.tsx) y con la sesión ya limpia manda al login. Sin
    // esto, cerrar sesión dejaba al usuario parado en la tab de Perfil: el
    // gate sólo corre cuando la ruta activa es `/`, y nadie navegaba ahí.
    // `replace` y no `push`: las tabs de la sesión anterior no son un "atrás".
    router.replace('/');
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
