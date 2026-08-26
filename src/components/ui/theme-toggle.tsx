import { Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { makeStyles } from '@/lib/theme/make-styles';
import { useTheme } from '@/lib/theme/theme-context';
import { minTapSize, radii } from '@/lib/theme/tokens';

/**
 * Alterna claro / oscuro.
 *
 * Al tocarlo se fija la preferencia explicita, o sea deja de seguir al sistema.
 * Es deliberado: si alguien lo toca es porque quiere ESE modo, no el del
 * celular. Mientras no lo toque nunca, la app sigue al sistema.
 *
 * El icono muestra a donde VA, no donde esta: en claro se ve una luna ("pasar a
 * oscuro"). Es la convencion de la mayoria de las apps y evita el momento de
 * duda de "¿el sol significa que estoy en claro o que lo voy a activar?".
 */
export function ThemeToggle() {
  const { mode, toggle } = useTheme();
  const styles = useStyles();
  const goingDark = mode === 'light';

  return (
    <Pressable
      onPress={toggle}
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}
      accessibilityRole="switch"
      accessibilityState={{ checked: mode === 'dark' }}
      accessibilityLabel={goingDark ? 'Activar modo oscuro' : 'Activar modo claro'}
      // El area tactil real es de 48px aunque el circulo se vea mas chico.
      hitSlop={8}
    >
      <Ionicons name={goingDark ? 'moon-outline' : 'sunny-outline'} size={20} style={styles.icon} />
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  root: {
    width: minTapSize,
    height: minTapSize,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surfaceMuted,
    borderWidth: 1,
    borderColor: c.border,
  },
  pressed: { backgroundColor: c.border },
  icon: { color: c.inkMuted },
}));
