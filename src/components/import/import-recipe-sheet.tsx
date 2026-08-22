import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { importRecipeFromUrl } from '@/lib/api/recipes';
import { cacheRecipe } from '@/lib/recipes/recipe-cache';
import { colors } from '@/lib/theme/colors';
import { radii, spacing, minTapSize } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { LoadingState } from '@/components/ui/loading-state';

const IMPORT_LOADING_MESSAGES = [
  'Descargando el video…',
  'Analizando la receta con IA…',
  'Todavía trabajando en esto…',
  'Ya casi terminamos…',
];

interface ImportRecipeSheetProps {
  visible: boolean;
  onClose: () => void;
  onImported: (recipeId: string) => void;
}

export function ImportRecipeSheet({ visible, onClose, onImported }: ImportRecipeSheetProps) {
  const insets = useSafeAreaInsets();
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestClose = () => {
    if (loading) return; // a request in flight can't be silently abandoned
    onClose();
  };

  const handleSubmit = async () => {
    if (!url.trim()) {
      Alert.alert('Atención', 'Ingresá un enlace válido');
      return;
    }
    setLoading(true);
    try {
      const recipe = await importRecipeFromUrl(url.trim());
      cacheRecipe(recipe);
      setLoading(false);
      setUrl('');
      onImported(recipe.id);
    } catch (error) {
      setLoading(false);
      Alert.alert('Error al importar', error instanceof Error ? error.message : 'Ocurrió un error inesperado.');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleRequestClose}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}
      >
        <Pressable style={styles.backdrop} onPress={handleRequestClose} accessibilityLabel="Cerrar" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.header}>
            <Text variant="subtitle">Agregar receta desde video</Text>
            <Pressable
              onPress={handleRequestClose}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              style={[styles.closeButton, loading && styles.closeButtonDisabled]}
            >
              <Ionicons name="close" size={20} color={colors.inkMuted} />
            </Pressable>
          </View>

          {loading ? (
            <LoadingState messages={IMPORT_LOADING_MESSAGES} />
          ) : (
            <View style={styles.form}>
              <Text variant="body" color={colors.inkMuted}>
                Pegá el enlace de Instagram o TikTok y te armamos la receta.
              </Text>
              <TextInput
                value={url}
                onChangeText={setUrl}
                placeholder="Pegá el enlace de Instagram o TikTok…"
                placeholderTextColor={colors.inkFaint}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
              <Button label="Extraer receta" onPress={handleSubmit} fullWidth size="lg" icon="link-outline" />
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  closeButton: { width: minTapSize - 12, height: minTapSize - 12, alignItems: 'center', justifyContent: 'center' },
  closeButtonDisabled: { opacity: 0.3 },
  form: { gap: spacing.lg, paddingBottom: spacing.md },
  input: {
    minHeight: minTapSize,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    color: colors.ink,
    fontSize: 15,
  },
});
