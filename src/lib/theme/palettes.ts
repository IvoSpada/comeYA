import type { RecipeComplexity } from '../recipes/types';

/**
 * The two palettes. Both expose the SAME keys — that is the contract that lets
 * every component read `c.surface` without caring which mode is active, and it
 * is what `Palette` below enforces at the type level: adding a key to one and
 * forgetting the other is a compile error, not a hole you find on a dark screen.
 *
 * Names are semantic on purpose (`surface`, `ink`, `border`), never literal
 * (`white`, `grey900`). In dark mode `surface` is nearly black and `ink` is
 * nearly white, so a literal name would be a lie in half the app.
 */
export const lightColors = {
  background: '#F7F6F2',
  surface: '#FFFFFF',
  surfaceMuted: '#EFEBE2',
  border: '#E3DFD3',
  ink: '#241C14',
  inkMuted: '#6E6656',
  inkFaint: '#9A927E',

  primary: '#D8572B',
  primaryDark: '#B8451F',
  primarySoft: '#FBE3D6',

  accent: '#3F7A5E',
  accentSoft: '#DEEEE4',

  gold: '#B9821A',
  goldSoft: '#F5E7C6',

  danger: '#C23B3B',
  dangerSoft: '#F8DEDE',

  /** Siempre blanco: es el texto sobre `primary`, que es naranja en los dos modos. */
  onPrimary: '#FFFFFF',
  overlay: 'rgba(36, 28, 20, 0.55)',

  /** El trazo del patron de fondo. Casi invisible a proposito. */
  pattern: 'rgba(36, 28, 20, 0.05)',
} as const;

/**
 * Dark no es el claro invertido: se mantiene el naranja de la identidad, y los
 * fondos van a un marron muy oscuro (no gris neutro) para que el calido de la
 * marca no choque. Los `*Soft` pasan de pastel claro a tinte oscuro saturado,
 * porque en dark siguen siendo el FONDO de un badge, no el texto.
 */
export const darkColors: Palette = {
  background: '#14100C',
  surface: '#1E1913',
  surfaceMuted: '#2A231B',
  border: '#3A3129',
  ink: '#F5F1E8',
  inkMuted: '#B0A695',
  inkFaint: '#7C7263',

  primary: '#F0703C',
  primaryDark: '#D8572B',
  primarySoft: '#43241A',

  accent: '#6FB893',
  accentSoft: '#1D3329',

  gold: '#E0A93C',
  goldSoft: '#3A2E14',

  danger: '#E56767',
  dangerSoft: '#3D1F1F',

  onPrimary: '#FFFFFF',
  overlay: 'rgba(0, 0, 0, 0.65)',

  pattern: 'rgba(245, 241, 232, 0.05)',
};

/** La forma que las dos paletas tienen que cumplir. */
export type Palette = { [K in keyof typeof lightColors]: string };

export type ThemeMode = 'light' | 'dark';

export const palettes: Record<ThemeMode, Palette> = {
  light: lightColors,
  dark: darkColors,
};

interface ComplexityStyle {
  fg: string;
  bg: string;
  label: string;
}

/**
 * Complejidad -> color. Recibe la paleta activa en vez de leer una fija, que es
 * lo que permite que el badge "Simple" siga siendo legible en los dos modos.
 */
export function getComplexityStyle(complexity: RecipeComplexity, c: Palette): ComplexityStyle {
  switch (complexity) {
    case 'simple':
      return { fg: c.accent, bg: c.accentSoft, label: 'Simple' };
    case 'medio':
      return { fg: c.gold, bg: c.goldSoft, label: 'Medio' };
    case 'complejo':
      return { fg: c.primaryDark, bg: c.primarySoft, label: 'Complejo' };
  }
}

const COMPLEXITY_LABELS: Record<RecipeComplexity, string> = {
  simple: 'Simple',
  medio: 'Medio',
  complejo: 'Complejo',
};

/** La etiqueta sola, para los usos que no necesitan color. */
export function getComplexityLabel(complexity: RecipeComplexity): string {
  return COMPLEXITY_LABELS[complexity];
}
