import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COMMON_INGREDIENTS } from '@/lib/constants/ingredients-options';
import { colors } from '@/lib/theme/colors';
import { radii, spacing, minTapSize } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';

interface IngredientsFilterModalProps {
  visible: boolean;
  selected: string[];
  onToggle: (ingredient: string) => void;
  onClose: () => void;
}

/** Home-only bottom sheet: multi-select checklist over the 12 fixed common ingredients. */
export function IngredientsFilterModal({ visible, selected, onToggle, onClose }: IngredientsFilterModalProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.header}>
          <Text variant="subtitle">Más filtros</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Cerrar" style={styles.closeButton}>
            <Ionicons name="close" size={20} color={colors.inkMuted} />
          </Pressable>
        </View>
        <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
          {COMMON_INGREDIENTS.map((ingredient) => {
            const isSelected = selected.includes(ingredient);
            return (
              <Pressable
                key={ingredient}
                onPress={() => onToggle(ingredient)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected }}
                style={styles.row}
              >
                <View style={[styles.checkbox, isSelected && styles.checkboxChecked]}>
                  {isSelected ? <Ionicons name="checkmark" size={14} color={colors.white} /> : null}
                </View>
                <Text variant="body">{ingredient}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={styles.footer}>
          <Button label={`Listo (${selected.length})`} onPress={onClose} fullWidth />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    maxHeight: '75%',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  closeButton: { width: minTapSize - 12, height: minTapSize - 12, alignItems: 'center', justifyContent: 'center' },
  list: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: minTapSize, gap: spacing.md },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
  footer: { paddingTop: spacing.md },
});
