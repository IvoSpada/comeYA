import type { RecipeComplexity } from '../recipes/types';

/**
 * New visual identity: a warm, appetite-forward palette (terracotta + ink +
 * sage) — deliberately not the original app's cream theme. Single source of
 * truth for color; components consume these tokens rather than hardcoding
 * hex values.
 */
export const colors = {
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

  white: '#FFFFFF',
  overlay: 'rgba(36, 28, 20, 0.55)',
} as const;

interface ComplexityStyle {
  fg: string;
  bg: string;
  label: string;
}

const COMPLEXITY_STYLES: Record<RecipeComplexity, ComplexityStyle> = {
  simple: { fg: colors.accent, bg: colors.accentSoft, label: 'Simple' },
  medio: { fg: colors.gold, bg: colors.goldSoft, label: 'Medio' },
  complejo: { fg: colors.primaryDark, bg: colors.primarySoft, label: 'Complejo' },
};

/** One source of truth for complexity → color, shared by badges and filter chips. */
export function getComplexityStyle(complexity: RecipeComplexity): ComplexityStyle {
  return COMPLEXITY_STYLES[complexity];
}

export function getComplexityLabel(complexity: RecipeComplexity): string {
  return COMPLEXITY_STYLES[complexity].label;
}
