import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/lib/theme/colors';

interface AppLogoProps {
  size?: number;
}

/** Placeholder brand mark — a stand-in for a future real logo asset. */
export function AppLogo({ size = 48 }: AppLogoProps) {
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size * 0.32 }]}>
      <Ionicons name="restaurant" size={size * 0.5} color={colors.white} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
