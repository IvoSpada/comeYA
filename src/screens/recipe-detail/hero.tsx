import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import type { Recipe } from '@/lib/recipes/types';
import { colors } from '@/lib/theme/colors';
import { spacing } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

/** Scrolls with the rest of the content — the back button is rendered separately, fixed over the whole screen. */
export function Hero({ recipe }: { recipe: Recipe }) {
  return (
    <View style={styles.root}>
      {recipe.imageUrl ? (
        <Image source={{ uri: recipe.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : (
        <View style={styles.placeholder}>
          <Ionicons name={recipe.source === 'user' ? 'videocam-outline' : 'restaurant-outline'} size={36} color={colors.inkFaint} />
          <Text variant="label" color={colors.inkMuted} style={styles.placeholderCaption}>
            {recipe.source === 'user' ? 'Importada desde un video' : 'Todavía no tiene foto'}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { height: 260, backgroundColor: colors.surfaceMuted },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  placeholderCaption: { marginTop: spacing.xs },
});
