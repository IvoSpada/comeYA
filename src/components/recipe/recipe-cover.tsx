import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { RecipeSummary } from '@/lib/recipes/types';
import { radii, spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

/**
 * Portada para las recetas que no tienen foto.
 *
 * El dataset sembrado no trae imágenes: sólo 30 de 12.690 recetas tienen
 * `image_url`, así que el 99,8% de la grilla caía en el mismo cuadro gris con
 * el mismo ícono. Repetido en pantalla se lee como "esto está roto", no como
 * "esta receta no tiene foto".
 *
 * En vez de eso cada receta recibe una portada estable y propia: el tono sale
 * de un hash de su id (siempre el mismo para la misma receta, así no parpadea
 * al reciclar celdas ni cambia entre pantallas) y el ícono sale de lo que
 * realmente es el plato — el título primero, los tags después.
 *
 * Sin dependencias nuevas y sin red: son dos Views y un ícono.
 */

interface CoverTint {
  bg: string;
  blob: string;
  fg: string;
}

/**
 * Tonos suaves de la identidad (terracota / salvia / oro / tinta), con
 * suficiente contraste con el ícono para que se lea sin gritar. Que sean seis
 * alcanza: en una grilla de 2-4 columnas nunca se ven dos iguales pegadas.
 */
const COVER_TINTS: CoverTint[] = [
  { bg: '#FBE3D6', blob: 'rgba(216, 87, 43, 0.12)', fg: '#B8451F' },
  { bg: '#DEEEE4', blob: 'rgba(63, 122, 94, 0.14)', fg: '#3F7A5E' },
  { bg: '#F5E7C6', blob: 'rgba(185, 130, 26, 0.14)', fg: '#8F6413' },
  { bg: '#EFEBE2', blob: 'rgba(36, 28, 20, 0.08)', fg: '#6E6656' },
  { bg: '#F6DFD9', blob: 'rgba(194, 59, 59, 0.10)', fg: '#A8412F' },
  { bg: '#E4EAE6', blob: 'rgba(36, 28, 20, 0.07)', fg: '#4A6157' },
];

/**
 * djb2. Determinista y sin dependencias: la misma receta saca siempre el mismo
 * tono, en esta sesión y en la próxima.
 */
function hashString(value: string): number {
  let hash = 5381;
  for (let i = 0; i < value.length; i++) {
    hash = ((hash << 5) + hash + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * Palabras del título → ícono. El orden importa: gana la primera que aparece.
 *
 * Cada palabra se busca al principio de una palabra del título, no en
 * cualquier lado: buscándola suelta, "mate" matcheaba adentro de "tomates" y
 * media carta de verduras terminaba con un ícono de taza de café. Como el
 * corte es sólo al principio, los plurales y las variantes siguen entrando
 * ("empanada" toma "empanadas", "bizcoch" toma "bizcochuelo").
 */
const TITLE_RULES: { icon: IconName; words: string[] }[] = [
  {
    icon: 'ice-cream-outline',
    // Sin 'pastel': en media Latinoamérica el pastel de papa o de carne es
    // salado. Los postres de verdad ya los toma el tag antes de llegar acá.
    words: [
      'postre', 'torta', 'bizcoch', 'budin', 'flan', 'helado',
      'mousse', 'brownie', 'galleta', 'alfajor', 'chocolate', 'dulce',
      'merengue', 'cheesecake', 'churro', 'panqueque', 'tiramisu', 'natilla',
    ],
  },
  {
    icon: 'wine-outline',
    words: ['coctel', 'trago', 'sangria', 'mojito', 'daiquiri', 'licor', 'ponche', 'margarita'],
  },
  {
    icon: 'cafe-outline',
    words: ['cafe', 'capuchino', 'chocolatada', 'licuado', 'batido', 'smoothie', 'infusion', 'mate', 'submarino'],
  },
  {
    icon: 'fish-outline',
    words: ['pescado', 'salmon', 'atun', 'merluza', 'bacalao', 'trucha', 'marisco', 'camaron', 'gamba', 'langostino', 'calamar', 'pulpo', 'mejillon', 'ceviche'],
  },
  {
    icon: 'egg-outline',
    words: ['huevo', 'tortilla', 'omelette', 'revuelto', 'frittata'],
  },
  {
    icon: 'leaf-outline',
    words: ['ensalada', 'vegano', 'vegetariano', 'brocoli', 'espinaca', 'lechuga', 'verdura', 'zucchini', 'calabacin', 'berenjena', 'acelga'],
  },
  {
    icon: 'pizza-outline',
    words: ['pizza', 'empanada', 'tarta', 'quiche', 'focaccia', 'masa', 'calzone', 'pastel'],
  },
  {
    icon: 'fast-food-outline',
    words: ['sandwich', 'hamburguesa', 'taco', 'burrito', 'quesadilla', 'arepa', 'pancho', 'choripan', 'tostada', 'wrap', 'nachos'],
  },
  {
    icon: 'flame-outline',
    words: ['asado', 'parrilla', 'al horno', 'horneado', 'a la plancha', 'guiso', 'estofado', 'puchero', 'locro'],
  },
  {
    icon: 'nutrition-outline',
    words: ['manzana', 'banana', 'frutilla', 'frutas', 'naranja', 'durazno', 'pera', 'mango', 'ananas'],
  },
];

/** Tags → ícono, para cuando el título no dice nada reconocible. */
const TAG_ICONS: { icon: IconName; tags: string[] }[] = [
  { icon: 'cafe-outline', tags: ['desayuno', 'merienda'] },
  { icon: 'leaf-outline', tags: ['recomendada-para-veganos', 'recomendada-para-vegetarianos'] },
  { icon: 'flame-outline', tags: ['recetas-al-horno', 'parrilla', 'asado'] },
];

/** Saca acentos para que "durazno" y "duraznó" caigan en la misma regla. */
function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** ¿Aparece `word` al principio de alguna palabra del título? */
function mentions(title: string, word: string): boolean {
  let from = 0;
  for (;;) {
    const at = title.indexOf(word, from);
    if (at === -1) return false;
    // Principio del título, o precedido por algo que no es una letra: así
    // "mate" entra en "mate cocido" pero no en "tomates".
    if (at === 0 || !/[a-z0-9]/.test(title[at - 1])) return true;
    from = at + 1;
  }
}

export function pickCoverIcon(recipe: RecipeSummary): IconName {
  // Una receta importada de un reel se anuncia como tal: ahí el ícono no es una
  // suposición sobre el plato, es información real sobre de dónde salió.
  if (recipe.source === 'user') return 'videocam-outline';

  const tags = new Set(recipe.tags.map(normalize));

  // El tag de postre va PRIMERO porque es dato del dataset, no una lectura del
  // título: gana sobre cualquier palabra suelta que pueda confundir.
  if (tags.has('postre') || tags.has('dulce')) return 'ice-cream-outline';

  const title = normalize(recipe.title);
  for (const rule of TITLE_RULES) {
    if (rule.words.some((word) => mentions(title, word))) return rule.icon;
  }

  for (const rule of TAG_ICONS) {
    if (rule.tags.some((tag) => tags.has(tag))) return rule.icon;
  }

  return 'restaurant-outline';
}

interface RecipeCoverProps {
  recipe: RecipeSummary;
  /** 'sm' para las celdas de la grilla; 'lg' para el hero del detalle y la card destacada. */
  size?: 'sm' | 'lg';
  /** Muestra la leyenda debajo del ícono — sólo entra bien en 'lg'. */
  showCaption?: boolean;
}

function RecipeCoverComponent({ recipe, size = 'sm', showCaption = false }: RecipeCoverProps) {
  const tint = COVER_TINTS[hashString(recipe.id) % COVER_TINTS.length];
  const iconSize = size === 'lg' ? 44 : 26;

  return (
    <View
      style={[styles.root, { backgroundColor: tint.bg }]}
      // Es decorativo: lo que describe la receta es el título, que ya está al lado.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {/* Dos círculos apenas visibles: rompen el plano sin competir con el ícono. */}
      <View style={[styles.blob, styles.blobLarge, { backgroundColor: tint.blob }]} />
      <View style={[styles.blob, styles.blobSmall, { backgroundColor: tint.blob }]} />

      <Ionicons name={pickCoverIcon(recipe)} size={iconSize} color={tint.fg} />

      {showCaption ? (
        <Text variant="caption" color={tint.fg} style={styles.caption}>
          {recipe.source === 'user' ? 'Importada desde un video' : 'Sin foto todavía'}
        </Text>
      ) : null}
    </View>
  );
}

/** Memoizada: la grilla monta más de cien celdas y esto sólo depende del id. */
export const RecipeCover = memo(RecipeCoverComponent);

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  blob: { position: 'absolute', borderRadius: radii.pill },
  blobLarge: { width: '85%', aspectRatio: 1, right: '-25%', bottom: '-35%' },
  blobSmall: { width: '45%', aspectRatio: 1, left: '-12%', top: '-18%' },
  caption: { marginTop: spacing.sm },
});
