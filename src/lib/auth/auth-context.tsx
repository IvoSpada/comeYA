import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { router } from 'expo-router';
import type { User } from '../recipes/types';
import { authenticateWithGoogle, fetchCurrentUser } from '../api/auth';
import { ApiError } from '../api/client';
import { clearSession, getSession, setSession, updateStoredUser } from '../storage/secure-session';
import { resetFavorites } from '../favorites/favorites-store';
import { resetImport } from '../import/import-store';
import { resetCountryFilter } from '../filters/country-filter-store';
import { resetRecipeCache } from '../recipes/recipe-cache';
import { resetOwnRecipeCount } from '@/hooks/use-catalog';
import { resetSeenRecommendations } from '../recipes/seen-recommendations';
import { completeOnboarding, isOnboardingPending, markOnboardingPending } from '../onboarding/onboarding-store';
import { signOutOfGoogle } from './google-signin';

type AuthStatus = 'loading' | 'signed-out' | 'signed-in';

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  token: string | null;
  /** Set when the most recent signInWithIdToken attempt failed; screens can show it inline. */
  error: string | null;
  /**
   * La persona se registró recién y todavía no terminó el tutorial. Vive acá y
   * no en la pantalla para que el gate de `/` (src/app/index.tsx) pueda decidir
   * sin esperar una lectura async del storage y sin parpadear un frame de tabs.
   */
  onboardingPending: boolean;
  /**
   * Devuelve si a esta cuenta le toca el tutorial. Se devuelve en vez de
   * leerse del contexto porque quien llama acaba de hacer await y su closure
   * todavía ve el `onboardingPending` viejo.
   */
  signInWithIdToken: (idToken: string) => Promise<{ onboardingPending: boolean }>;
  /** Cierra el tutorial (lo terminó o lo salteó) y lo persiste para esa cuenta. */
  finishOnboarding: () => Promise<void>;
  logout: () => Promise<void>;
  updatePlan: (plan: User['plan']) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [onboardingPending, setOnboardingPending] = useState(false);

  useEffect(() => {
    (async () => {
      const session = await getSession();
      if (!session) {
        setStatus('signed-out');
        return;
      }
      // Antes de pasar a 'signed-in': si está pendiente y el status cambia
      // primero, el gate alcanza a mandar a las tabs y el tutorial se pierde.
      setOnboardingPending(await isOnboardingPending(session.user.id));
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
          resetImport();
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
      const { token: appToken, user: appUser, isNewUser } = await authenticateWithGoogle(idToken);
      await setSession(appToken, appUser);
      // Se persiste además de guardarse en memoria: si la app se cierra en la
      // mitad del tutorial, al volver sigue pendiente (ver onboarding-store).
      if (isNewUser) await markOnboardingPending(appUser.id);
      setOnboardingPending(isNewUser);
      setToken(appToken);
      setUser(appUser);
      setStatus('signed-in');
      return { onboardingPending: isNewUser };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No pudimos iniciar sesión.';
      setError(message);
      throw err;
    }
  }, []);

  const finishOnboarding = useCallback(async () => {
    setOnboardingPending(false);
    if (user) await completeOnboarding(user.id);
  }, [user]);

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
    resetImport();
    setToken(null);
    setUser(null);
    setOnboardingPending(false);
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
    () => ({ status, user, token, error, onboardingPending, signInWithIdToken, finishOnboarding, logout, updatePlan }),
    [status, user, token, error, onboardingPending, signInWithIdToken, finishOnboarding, logout, updatePlan]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
