import { getJSON, setJSON } from '../storage/app-storage';

/**
 * Recuerda, por cuenta y por dispositivo, si la persona ya vio el tutorial.
 *
 * Se marca "pendiente" en el momento del registro (POST /auth/google devuelve
 * `isNewUser`) y se limpia recién cuando termina o saltea el carrusel. Guardar
 * el estado intermedio, y no un simple "ya lo vio", es lo que hace que cerrar
 * la app en la mitad del tutorial no se lo coma: al volver a abrir sigue
 * pendiente y el gate de `/` lo manda de nuevo ahí.
 *
 * La clave lleva el id de usuario: dos cuentas en el mismo teléfono tienen cada
 * una su propio estado, y por eso el logout NO borra nada — si el mismo usuario
 * vuelve a entrar, ya lo vio.
 */

/** El sufijo `.v1` deja lugar a mostrar un tutorial nuevo más adelante sin pisar este. */
const KEY_PREFIX = 'comeya.onboarding.v1.';

function keyFor(userId: string): string {
  return `${KEY_PREFIX}${userId}`;
}

type OnboardingState = 'pending' | 'done';

export async function markOnboardingPending(userId: string): Promise<void> {
  await setJSON<OnboardingState>(keyFor(userId), 'pending');
}

export async function completeOnboarding(userId: string): Promise<void> {
  await setJSON<OnboardingState>(keyFor(userId), 'done');
}

/**
 * Solo 'pending' devuelve true. Un usuario que ya existía antes de que este
 * tutorial existiera no tiene nada guardado (null) y no lo ve: el tutorial es
 * para quien recien se registra, no para quien vuelve a instalar la app.
 */
export async function isOnboardingPending(userId: string): Promise<boolean> {
  return (await getJSON<OnboardingState>(keyFor(userId))) === 'pending';
}
