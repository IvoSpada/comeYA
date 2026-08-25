import type { Ionicons } from '@expo/vector-icons';

interface OnboardingBullet {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
}

export interface OnboardingSlide {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  bullets: OnboardingBullet[];
}

/**
 * El contenido del tutorial, separado de la pantalla a propósito: es lo único
 * que hay que tocar para reescribirlo, y deja la pantalla como puro layout.
 *
 * Cada slide describe una de las tres cosas que la app hace de verdad — Inicio,
 * Recetas y Chat — en el mismo orden que las tabs, para que lo que se cuenta
 * coincida con lo que se ve al salir de acá.
 */
export const SLIDES: OnboardingSlide[] = [
  {
    key: 'decidir',
    icon: 'restaurant',
    title: 'Decidí qué comer',
    description:
      'Contale cuánto tiempo tenés y con qué contás, y comeYA te propone una receta concreta. Nada de scrollear una lista infinita.',
    bullets: [
      { icon: 'options-outline', text: 'Filtrá por tiempo, complejidad, ingredientes y país' },
      { icon: 'shuffle-outline', text: '¿No te convence? Pedile algo parecido, distinto, más simple o más elaborado' },
      { icon: 'time-outline', text: 'Marcá lo que cocinaste y llevá el registro de lo último que comiste' },
    ],
  },
  {
    key: 'recetas',
    icon: 'book',
    title: 'Buscá y guardá',
    description: 'En Recetas está el catálogo completo, con buscador y los mismos filtros. Lo que te gusta queda a mano.',
    bullets: [
      { icon: 'search-outline', text: 'Buscá por nombre o filtrá por tipo de plato' },
      { icon: 'heart-outline', text: 'Guardá favoritas y volvé a encontrarlas en un toque' },
      { icon: 'videocam-outline', text: 'Pegá un link de Instagram o TikTok y la receta del video se guarda sola' },
    ],
  },
  {
    key: 'chat',
    icon: 'chatbubble-ellipses',
    title: 'Preguntale al chat',
    description:
      'Contale qué tenés en la heladera o qué se te antoja. Si está en el catálogo te la muestra, y si no, te la inventa.',
    bullets: [
      { icon: 'sparkles-outline', text: 'Te arma recetas nuevas a tu medida' },
      { icon: 'bookmark-outline', text: 'La que te gustó la guardás y queda entre tus recetas' },
      { icon: 'refresh-outline', text: 'Cada vez que abrís la app el chat arranca de cero' },
    ],
  },
];
