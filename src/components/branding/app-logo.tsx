import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';

interface AppLogoProps {
  size?: number;
}

/**
 * La marca de comeYA.
 *
 * El asset ya viene como azulejo terminado (cuadrado redondeado con su propio
 * fondo naranja), así que acá no se le pone ni fondo ni ícono encima: alcanza
 * con dibujarlo del tamaño pedido. El `borderRadius` sí va, para recortar el
 * antialiasing de las esquinas del PNG y que no quede un halo claro.
 *
 * Usa una copia de 256 px del mismo arte que el ícono del launcher, y no el
 * `icon.png` de 1024: esto se dibuja a 72 pt como mucho, y el grande pesa diez
 * veces más para nada.
 */
export function AppLogo({ size = 48 }: AppLogoProps) {
  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: size * 0.22 }]}>
      <Image
        source={require('../../../assets/images/logo-mark.png')}
        style={styles.image}
        contentFit="contain"
        accessibilityLabel="comeYA"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
});
