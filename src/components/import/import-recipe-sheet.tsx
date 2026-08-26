import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing, minTapSize } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';

interface ImportRecipeSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Hands the URL off and returns immediately — the extraction runs in the background. */
  onSubmit: (url: string) => void;
}

/**
 * Just the form. The extraction itself is owned by the screen so it keeps
 * running after this closes — the user gets a tappable toast when it lands
 * instead of being held here for ~30s watching a spinner.
 */
export function ImportRecipeSheet({ visible, onClose, onSubmit }: ImportRecipeSheetProps) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [url, setUrl] = useState('');

  const handleRequestClose = () => {
    onClose();
  };

  const handleSubmit = () => {
    const trimmed = url.trim();
    if (!trimmed) {
      Alert.alert('Atención', 'Ingresá un enlace válido');
      return;
    }
    setUrl('');
    onSubmit(trimmed);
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
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              style={styles.closeButton}
            >
              <Ionicons name="close" size={20} color={colors.inkMuted} />
            </Pressable>
          </View>

          <View style={styles.form}>
            <Text variant="body" color={colors.inkMuted}>
              Pegá el enlace de Instagram o TikTok y te armamos la receta. Podés seguir usando la app mientras
              tanto — te avisamos cuando esté lista.
            </Text>
            <TextInput
              value={url}
              onChangeText={setUrl}
              placeholder="Pegá el enlace de Instagram o TikTok…"
              placeholderTextColor={colors.inkFaint}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
              onSubmitEditing={handleSubmit}
              returnKeyType="go"
            />
            <Button label="Extraer receta" onPress={handleSubmit} fullWidth size="lg" icon="link-outline" />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: c.overlay },
  sheet: {
    backgroundColor: c.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  closeButton: { width: minTapSize - 12, height: minTapSize - 12, alignItems: 'center', justifyContent: 'center' },
  form: { gap: spacing.lg, paddingBottom: spacing.md },
  input: {
    minHeight: minTapSize,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    color: c.ink,
    fontSize: 15,
  },
}));
