import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { getJSON, setJSON } from '../storage/app-storage';
import { palettes, type Palette, type ThemeMode } from './palettes';

/**
 * 'system' sigue al celular; 'light'/'dark' son una eleccion explicita que
 * sobreescribe al sistema y se recuerda entre sesiones.
 */
export type ThemePreference = ThemeMode | 'system';

const STORAGE_KEY = 'comeya.theme.preference';

interface ThemeValue {
  /** La paleta activa. Es lo que consume `makeStyles` y todo el resto. */
  colors: Palette;
  /** El modo REAL que se esta pintando, ya resuelto contra el sistema. */
  mode: ThemeMode;
  /** Lo que el usuario eligio, que puede ser 'system'. */
  preference: ThemePreference;
  setPreference: (next: ThemePreference) => void;
  /** Claro <-> oscuro. Al tocarlo, deja de seguir al sistema a proposito. */
  toggle: () => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  // La preferencia guardada se lee async, asi que el primer frame sale con
  // 'system'. Es lo correcto: seguir al celular es mejor default que forzar
  // claro y hacer un flash blanco en un celular en modo oscuro.
  useEffect(() => {
    let alive = true;
    getJSON<ThemePreference>(STORAGE_KEY).then((saved) => {
      if (alive && (saved === 'light' || saved === 'dark' || saved === 'system')) {
        setPreferenceState(saved);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    // No se espera: si falla el guardado, el tema igual cambia en pantalla.
    void setJSON(STORAGE_KEY, next);
  }, []);

  const mode: ThemeMode = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;

  const toggle = useCallback(() => {
    setPreference(mode === 'dark' ? 'light' : 'dark');
  }, [mode, setPreference]);

  const value = useMemo<ThemeValue>(
    () => ({ colors: palettes[mode], mode, preference, setPreference, toggle }),
    [mode, preference, setPreference, toggle]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme() fuera de <ThemeProvider>. Falta envolver en src/app/_layout.tsx.');
  return value;
}

/** Atajo para el caso mas comun: solo la paleta. */
export function useColors(): Palette {
  return useTheme().colors;
}
