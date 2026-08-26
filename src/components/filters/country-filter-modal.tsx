import { ActivityIndicator, FlatList, Modal, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { countryName } from '@/lib/constants/countries';
import type { CountryOption } from '@/lib/api/recipes';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing, minTapSize } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

interface CountryFilterModalProps {
  visible: boolean;
  /** los países que ofrece el checklist, ya sin el que tiene botón propio */
  options: CountryOption[];
  selected: readonly string[];
  loading: boolean;
  error: string | null;
  onToggle: (code: string) => void;
  onClearAll: () => void;
  onClose: () => void;
  onRetry: () => void;
}

/**
 * Checklist de orígenes. Los países no están hardcodeados: salen de
 * `GET /recipes/countries`, así que la lista es exactamente lo que hay
 * sembrado en la base, con la cantidad de recetas de cada uno.
 */
export function CountryFilterModal({
  visible,
  options,
  selected,
  loading,
  error,
  onToggle,
  onClearAll,
  onClose,
  onRetry,
}: CountryFilterModalProps) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const selectedCount = options.filter((option) => selected.includes(option.code)).length;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.header}>
          <Text variant="subtitle">Otros orígenes</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Cerrar" style={styles.closeButton}>
            <Ionicons name="close" size={20} color={colors.inkMuted} />
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : error ? (
          <View style={styles.centerState}>
            <Ionicons name="cloud-offline-outline" size={22} color={colors.danger} />
            <Text variant="caption" color={colors.inkMuted} align="center">
              No pudimos cargar los orígenes.
            </Text>
            <Button label="Reintentar" variant="ghost" size="md" onPress={onRetry} />
          </View>
        ) : options.length === 0 ? (
          <View style={styles.centerState}>
            <Text variant="caption" color={colors.inkMuted} align="center">
              Todavía no hay recetas de otros países en el catálogo.
            </Text>
          </View>
        ) : (
          <FlatList
            data={options}
            keyExtractor={(option) => option.code}
            style={styles.list}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <Checkbox
                label={countryName(item.code)}
                count={item.count}
                checked={selected.includes(item.code)}
                onPress={() => onToggle(item.code)}
              />
            )}
          />
        )}

        <View style={styles.footer}>
          {selectedCount > 0 ? (
            <Pressable onPress={onClearAll} accessibilityRole="button" style={styles.clearRow}>
              <Text variant="caption" color={colors.primary} weight="700">
                Quitar todos
              </Text>
            </Pressable>
          ) : null}
          <Button label={selectedCount > 0 ? `Listo (${selectedCount})` : 'Listo'} onPress={onClose} fullWidth />
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((c) => ({
  backdrop: { flex: 1, backgroundColor: c.overlay },
  sheet: {
    backgroundColor: c.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    maxHeight: '75%',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  closeButton: { width: minTapSize - 12, height: minTapSize - 12, alignItems: 'center', justifyContent: 'center' },
  list: { flexGrow: 0 },
  centerState: { paddingVertical: spacing['3xl'], alignItems: 'center', gap: spacing.sm },
  footer: { paddingTop: spacing.md, gap: spacing.sm },
  clearRow: { alignSelf: 'center', minHeight: minTapSize - 20, justifyContent: 'center' },
}));
