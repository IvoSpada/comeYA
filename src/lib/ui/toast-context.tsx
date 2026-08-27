import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import { Toast } from '@/components/ui/toast';

export interface ToastOptions {
  message: string;
  icon?: keyof typeof Ionicons.glyphMap;
  /** Makes the banner tappable — the primary way to jump to whatever it announced. */
  onPress?: () => void;
  /** Trailing hint shown next to the chevron, e.g. "Ver". */
  actionLabel?: string;
  /** Shows a spinner instead of the icon, for work still running. */
  busy?: boolean;
  /** ms before auto-hiding. Pass 0 to keep it up until replaced or hidden explicitly. */
  duration?: number;
  /**
   * Lets the user close it by tapping. Use together with `duration: 0` for
   * failures of background work: an error that lands 30s later, once the user
   * has looked away, must not disappear on its own before they read it.
   */
  dismissible?: boolean;
  /** Offset above the safe area, to clear whatever fixed bar the current screen has. */
  bottomOffset?: number;
}

interface ToastContextValue {
  showToast: (options: ToastOptions) => void;
  hideToast: () => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const DEFAULT_DURATION_MS = 3200;
/**
 * Despeja la barra de tabs para que el banner nunca quede encima. Exportado
 * porque las pantallas con un boton fijo abajo (Recetas) tienen que sumarle el
 * alto de ese boton para no taparlo.
 */
export const TAB_BAR_TOAST_OFFSET = 60;
const DEFAULT_BOTTOM_OFFSET = TAB_BAR_TOAST_OFFSET;

/**
 * App-wide toast host, mounted once above the navigator. Lives at the root so
 * a message raised by one screen (e.g. a video import that finished while the
 * user moved on) still reaches them wherever they are.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastOptions | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const hideToast = useCallback(() => {
    clearTimer();
    setToast(null);
  }, [clearTimer]);

  const showToast = useCallback(
    (options: ToastOptions) => {
      clearTimer();
      setToast(options);
      const duration = options.duration ?? DEFAULT_DURATION_MS;
      // duration 0 = sticky (used while a background task is still running).
      if (duration > 0) {
        timer.current = setTimeout(() => setToast(null), duration);
      }
    },
    [clearTimer]
  );

  useEffect(() => clearTimer, [clearTimer]);

  const value = useMemo<ToastContextValue>(() => ({ showToast, hideToast }), [showToast, hideToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Toast
        visible={toast !== null}
        message={toast?.message ?? ''}
        icon={toast?.icon}
        busy={toast?.busy}
        actionLabel={toast?.actionLabel ?? (toast?.dismissible && !toast?.onPress ? 'Cerrar' : undefined)}
        bottomOffset={toast?.bottomOffset ?? DEFAULT_BOTTOM_OFFSET}
        onPress={
          toast?.onPress
            ? () => {
                hideToast();
                toast.onPress?.();
              }
            : toast?.dismissible
              ? hideToast
              : undefined
        }
      />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
}
