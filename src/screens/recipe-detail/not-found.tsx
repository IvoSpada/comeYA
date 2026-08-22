import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { Screen } from '@/components/ui/screen';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { spacing } from '@/lib/theme/tokens';

export function RecipeNotFound() {
  return (
    <Screen edges={['top', 'bottom']} style={styles.root}>
      <EmptyState icon="help-buoy-outline" title="No encontramos esta receta" description="Puede que el enlace esté roto o que ya no esté disponible.">
        <Button label="Volver" onPress={() => router.back()} />
      </EmptyState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
});
