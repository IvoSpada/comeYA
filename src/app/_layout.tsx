import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '@/lib/auth/auth-context';
import { ToastProvider } from '@/lib/ui/toast-context';

// No native header anywhere in the app — every pushed screen renders its
// own in-content back control instead (see recipe/[id].tsx and premium.tsx).
export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        {/* Toast host at the root: a background import that finishes after the
            user moved on still surfaces wherever they are. */}
        <ToastProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="recipe/[id]" />
            <Stack.Screen name="premium" />
          </Stack>
        </ToastProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
