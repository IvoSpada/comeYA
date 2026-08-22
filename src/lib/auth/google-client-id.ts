/** Platform-agnostic — just reads the configured OAuth web client id. */
export function getGoogleClientId(): string {
  return process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
}
