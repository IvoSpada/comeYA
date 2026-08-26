import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing, minTapSize } from '@/lib/theme/tokens';
import { Text } from '@/components/ui/text';

interface EquipmentListProps {
  items: string[];
  onAdd: (item: string) => void;
  onRemove: (item: string) => void;
}

/** Local, in-memory only — resets to the defaults every app launch, by design. */
export function EquipmentList({ items, onAdd, onRemove }: EquipmentListProps) {
  const colors = useColors();
  const styles = useStyles();
  const [draft, setDraft] = useState('');

  const handleAdd = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (items.includes(trimmed)) return; // exact-string (case-sensitive) dedupe
    onAdd(trimmed);
    setDraft('');
  };

  return (
    <View style={styles.root}>
      <View style={styles.chipWrap}>
        {items.map((item) => (
          <Pressable
            key={item}
            onPress={() => onRemove(item)}
            accessibilityRole="button"
            accessibilityLabel={`Quitar ${item}`}
            style={styles.chip}
          >
            <Text variant="label">{item}</Text>
            <Ionicons name="close" size={14} color={colors.inkMuted} />
          </Pressable>
        ))}
      </View>
      <View style={styles.addRow}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Agregar equipamiento…"
          placeholderTextColor={colors.inkFaint}
          style={styles.input}
          returnKeyType="done"
          onSubmitEditing={handleAdd}
        />
        <Pressable onPress={handleAdd} accessibilityRole="button" accessibilityLabel="Agregar" style={styles.addButton}>
          <Ionicons name="add" size={20} color={colors.onPrimary} />
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { gap: spacing.md },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  addRow: { flexDirection: 'row', gap: spacing.sm },
  input: {
    flex: 1,
    minHeight: minTapSize - 8,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    color: c.ink,
    fontSize: 15,
  },
  addButton: {
    width: minTapSize - 8,
    height: minTapSize - 8,
    borderRadius: radii.md,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
