import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

/**
 * Notificación local de "tu receta ya está".
 *
 * Es LOCAL, no push: no hay servidor de notificaciones ni token de dispositivo.
 * La app dispara la notificación ella misma cuando el import termina, y eso
 * alcanza porque el import corre adentro de esta app. La contracara es que sólo
 * funciona con la app viva en segundo plano — si el sistema la mató, no hay
 * nadie que la dispare (la receta igual queda guardada: la termina el backend).
 *
 * En web esto no existe: ver la variante `.web.ts`.
 */

/** Canal de Android. Sin uno, en Android 8+ la notificación no se muestra. */
const CHANNEL_ID = 'recipe-imports';

/**
 * Cómo se ve una notificación que llega con la app en primer plano. Hoy no
 * disparamos ninguna en ese caso (con la app abierta alcanza el toast), pero el
 * handler tiene que estar igual: sin él, expo-notifications avisa por consola y
 * no muestra nada.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** El permiso se pide una sola vez por sesión, aunque se importen diez recetas. */
let permission: Promise<boolean> | null = null;

async function requestPermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Recetas importadas',
        description: 'Avisa cuando termina de importarse una receta desde un video.',
        // HIGH y no DEFAULT a propósito: la gracia de esto es enterarse
        // mientras estás en otra app, así que tiene que asomarse. Es un evento
        // raro (lo pide la persona, y el backend limita a 10 por hora), no una
        // fuente de ruido.
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 100, 200],
      });
    }

    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    // Ya dijo que no y el sistema no deja volver a preguntar: insistir sólo
    // gastaría una llamada.
    if (!current.canAskAgain) return false;

    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    // Sin permiso la app funciona igual, sólo que sin aviso.
    return false;
  }
}

/** Pide el permiso si hace falta. Devuelve si quedó concedido. */
export function ensureNotificationsAllowed(): Promise<boolean> {
  if (!permission) permission = requestPermission();
  return permission;
}

interface RecipeReadyOptions {
  title: string;
  body: string;
  /** Viaja en la notificación para poder abrir la receta al tocarla. */
  recipeId?: string;
}

/** Muestra la notificación ya mismo (`trigger: null`). No tira nunca. */
export async function notifyImportFinished({ title, body, recipeId }: RecipeReadyOptions): Promise<void> {
  try {
    if (!(await ensureNotificationsAllowed())) return;
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: recipeId ? { recipeId } : {},
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
      trigger: null,
    });
  } catch {
    // Que no se pueda notificar no puede romper el import.
  }
}

/**
 * Avisa cuando tocan una notificación nuestra, con el id de la receta si lo
 * lleva. Devuelve la función para desuscribirse.
 */
export function subscribeToNotificationTaps(handler: (recipeId: string | null) => void): () => void {
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data as { recipeId?: unknown } | null;
    const recipeId = typeof data?.recipeId === 'string' ? data.recipeId : null;
    handler(recipeId);
  });
  return () => subscription.remove();
}
