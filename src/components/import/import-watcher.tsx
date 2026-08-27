import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useImport } from '@/lib/import/import-store';
import { IMPORT_STAGES, stageIndex } from '@/lib/import/stages';
import { notifyImportFinished, subscribeToNotificationTaps } from '@/lib/notifications/import-notifications';
import { TAB_BAR_TOAST_OFFSET, useToast } from '@/lib/ui/toast-context';
import { minTapSize, spacing } from '@/lib/theme/tokens';

/** Recetas es la unica pantalla con un boton fijo abajo, y es la que lanza el import. */
const RECETAS_PATH = '/recetas';

/**
 * Cuanto tiene que subir el toast para no taparle el boton fijo a Recetas: lo
 * que ya despeja la barra de tabs, mas el alto del boton y sus separaciones.
 */
const TOAST_ABOVE_IMPORT_CTA = TAB_BAR_TOAST_OFFSET + spacing.lg + minTapSize + spacing.sm;

/**
 * Convierte el estado del import en avisos: el toast mientras corre y cuando
 * termina, y la notificación del sistema si la app quedó en segundo plano.
 *
 * No dibuja nada. Vive en la raíz, al lado del host de toasts, porque el import
 * sobrevive a cualquier pantalla: si esto viviera en Recetas, cambiar de tab en
 * el momento equivocado se comía el aviso.
 */
export function ImportWatcher() {
  const { showToast, hideToast } = useToast();
  const state = useImport();
  const pathname = usePathname();
  // En Recetas el boton de abajo ya dice en que paso va y abre el progreso: un
  // toast arriba seria la misma informacion dos veces, y ademas lo taparia.
  const onRecetas = pathname === RECETAS_PATH;

  /** El último import ya anunciado, para no repetir el aviso en cada render. */
  const announced = useRef(0);

  const { status, stage, watchers, runId, recipe, error } = state;

  // Mientras corre: toast fijo con el paso actual, y tocarlo abre el detalle.
  // No hace falta en dos casos: con la pantalla de progreso abierta (sería
  // repetir arriba lo que se está mirando en grande) y en Recetas, donde el
  // botón de abajo ya cumple ese papel.
  useEffect(() => {
    if (status !== 'running') return;
    if (watchers > 0 || onRecetas) {
      hideToast();
      return;
    }

    const current = IMPORT_STAGES[stageIndex(stage)];
    showToast({
      message: current ? `${current.title}…` : 'Extrayendo la receta del video…',
      busy: true,
      duration: 0,
      actionLabel: 'Ver progreso',
      onPress: () => router.push('/import-progress'),
    });
  }, [status, stage, watchers, onRecetas, showToast, hideToast]);

  // Cuando termina (bien o mal), una sola vez por import.
  useEffect(() => {
    if (status !== 'done' && status !== 'error') return;
    if (announced.current === runId) return;
    announced.current = runId;

    // La notificación es para cuando la persona se fue a otra app. Con la app
    // adelante ya está el toast, y dos avisos del mismo hecho son ruido.
    const inBackground = AppState.currentState !== 'active';
    const watching = watchers > 0;

    // El aviso final SÍ sale en Recetas (el botón volvió a su estado normal y
    // no queda ninguna otra señal), así que ahí tiene que subir para no taparlo.
    const bottomOffset = onRecetas ? TOAST_ABOVE_IMPORT_CTA : undefined;

    if (status === 'done' && recipe) {
      if (!watching) {
        showToast({
          message: `Receta lista: ${recipe.title}`,
          icon: 'sparkles',
          actionLabel: 'Ver',
          onPress: () => router.push(`/recipe/${recipe.id}`),
          duration: 6000,
          bottomOffset,
        });
      }
      if (inBackground) {
        void notifyImportFinished({
          title: '¡Tu receta ya está lista!',
          body: `${recipe.title} — tocá para verla.`,
          recipeId: recipe.id,
        });
      }
      return;
    }

    const message = error ?? 'No pudimos extraer la receta.';
    if (!watching) {
      // Pegajoso a propósito: para cuando esto falla ya pasaron ~30s y la
      // persona está mirando otra cosa. Se cierra tocándolo, no solo.
      showToast({ message, icon: 'alert-circle', duration: 0, dismissible: true, bottomOffset });
    }
    if (inBackground) {
      void notifyImportFinished({ title: 'No pudimos importar esa receta', body: message });
    }
  }, [status, runId, recipe, error, watchers, onRecetas, showToast]);

  // Tocar la notificación abre la receta directamente.
  useEffect(() => {
    return subscribeToNotificationTaps((recipeId) => {
      if (recipeId) router.push(`/recipe/${recipeId}`);
    });
  }, []);

  return null;
}
