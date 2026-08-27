/**
 * En web no hay notificaciones: la pestaña ya muestra el progreso y el toast,
 * y pedir el permiso del navegador para un aviso que sólo tiene sentido con la
 * app cerrada no compra nada. Los stubs existen para que el resto del código no
 * tenga que preguntar en qué plataforma está.
 *
 * Ver `import-notifications.ts` para la implementación real (Android/iOS).
 */

export function ensureNotificationsAllowed(): Promise<boolean> {
  return Promise.resolve(false);
}

export function notifyImportFinished(_options: { title: string; body: string; recipeId?: string }): Promise<void> {
  return Promise.resolve();
}

export function subscribeToNotificationTaps(_handler: (recipeId: string | null) => void): () => void {
  return () => {};
}
