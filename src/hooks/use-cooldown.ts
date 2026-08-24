import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Cuenta regresiva en segundos, para cuando el backend pide frenar (429).
 *
 * Sin esto, un tope de uso se ve como un error suelto y la persona vuelve a
 * tocar el botón enseguida, come otro 429 y no entiende nada. Con la cuenta,
 * el control queda deshabilitado y dice exactamente cuánto falta.
 *
 * El estado es de UI: el que manda de verdad es el backend, que rechaza igual
 * aunque alguien saltee esto. Acá solo se evita el intento condenado.
 */
export interface Cooldown {
  /** Segundos que faltan; 0 cuando ya se puede reintentar. */
  secondsLeft: number;
  active: boolean;
  /** Arranca (o extiende) la espera. Un valor menor al actual no la acorta. */
  start: (seconds: number) => void;
  clear: () => void;
}

export function useCooldown(): Cooldown {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = useCallback(() => {
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => stopTimer, [stopTimer]);

  const start = useCallback(
    (seconds: number) => {
      const target = Math.max(0, Math.ceil(seconds));
      if (target === 0) return;

      // Nunca acortar: si ya estábamos esperando más, ese es el tope real.
      setSecondsLeft((current) => Math.max(current, target));

      if (timer.current) return;
      timer.current = setInterval(() => {
        setSecondsLeft((current) => {
          if (current <= 1) {
            stopTimer();
            return 0;
          }
          return current - 1;
        });
      }, 1000);
    },
    [stopTimer]
  );

  const clear = useCallback(() => {
    stopTimer();
    setSecondsLeft(0);
  }, [stopTimer]);

  return { secondsLeft, active: secondsLeft > 0, start, clear };
}
