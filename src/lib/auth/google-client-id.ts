/**
 * El OAuth web client id que la app usa para pedirle a Google el id_token.
 *
 * Ese id termina siendo el `aud` del token, y el backend rechaza cualquier
 * token cuyo `aud` no este en su lista (ver googleAudiences() en comeBACK).
 * Por eso no hay default: un valor inventado no falla al compilar, falla en
 * Android con un `DEVELOPER_ERROR` pelado que no dice nada. Antes devolvia
 * '' cuando faltaba la variable y el error llegaba igual de mudo.
 *
 * No es un secreto: viaja dentro de cada APK. Va commiteado en eas.json para
 * que la maquina de build de EAS lo tenga (no ve el `.env`, que esta
 * gitignoreado), y en `.env` para desarrollo local.
 */
export function getGoogleClientId(): string {
  const clientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  if (!clientId) {
    throw new Error(
      'Falta EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID. En local va en .env; en un build de EAS, en el bloque "env" del perfil en eas.json.'
    );
  }
  return clientId;
}
