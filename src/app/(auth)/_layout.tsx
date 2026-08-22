import { Stack } from 'expo-router';

/** No back target — this is the root when unauthenticated. */
export default function AuthGroupLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
