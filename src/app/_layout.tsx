import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '@/lib/auth/auth-context';
import { ThemeProvider, useTheme } from '@/lib/theme/theme-context';
import { ToastProvider } from '@/lib/ui/toast-context';
import { ImportWatcher } from '@/components/import/import-watcher';

// No native header anywhere in the app — every pushed screen renders its
// own in-content back control instead (see recipe/[id].tsx and premium.tsx).
export default function RootLayout() {
  return (
    // ThemeProvider va por fuera de todo: la paleta la necesita hasta el toast,
    // que se monta a nivel raiz.
    <ThemeProvider>
      <SafeAreaProvider>
        <AuthProvider>
          {/* Toast host at the root: a background import that finishes after the
              user moved on still surfaces wherever they are. */}
          <ToastProvider>
            {/* Adentro del ToastProvider porque avisa con toasts, y en la raíz
                porque el import sobrevive a cualquier pantalla. */}
            <ImportWatcher />
            <ThemedStatusBar />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="onboarding" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="recipe/[id]" />
              <Stack.Screen name="premium" />
              <Stack.Screen name="import-progress" />
            </Stack>
          </ToastProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </ThemeProvider>
  );
}

/**
 * Estaba fijo en "dark" (iconos oscuros, pensados para fondo claro). En modo
 * oscuro eso deja la hora y la bateria negras sobre un fondo casi negro, o sea
 * invisibles. Se invierte con el tema.
 */
function ThemedStatusBar() {
  const { mode } = useTheme();
  return <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />;
}
