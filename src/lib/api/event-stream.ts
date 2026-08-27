import { ApiError, resolveApiBaseUrl } from './client';
import { drainEvents } from './sse-parse';

/**
 * Lector de Server-Sent Events sobre XMLHttpRequest.
 *
 * Por que XHR y no `fetch`: en React Native `fetch` es un polyfill sobre XHR
 * que NO expone `response.body`, asi que devuelve el cuerpo entero recien
 * cuando termina — justo lo contrario de lo que sirve para mostrar progreso.
 * XHR si entrega el texto de a pedazos (`onprogress` con `responseText`
 * acumulado), y hace lo mismo en el navegador, asi que este archivo es uno solo
 * para las dos plataformas y no necesita variante `.web.ts`.
 *
 * Ojo con una sutileza de RN: la entrega incremental se activa SOLO si hay un
 * `onprogress` (o un `onreadystatechange`) asignado antes del `send`. Sin eso
 * el pedido funciona igual pero los eventos llegan todos juntos al final.
 */

interface EventStreamOptions {
  token?: string | null;
  body?: unknown;
  /** Se llama con cada evento ya parseado, en orden. */
  onEvent: (event: Record<string, unknown>) => void;
}

/**
 * Sin un solo byte por este tiempo, se da la conexion por muerta. El backend
 * manda un keepalive cada 10s, asi que este silencio no puede pasar con una
 * conexion sana.
 */
const STALL_TIMEOUT_MS = 45_000;

/** Traduce una respuesta que no es 2xx al mismo contrato de error que `fetchJSON`. */
function errorFromResponse(xhr: XMLHttpRequest): ApiError {
  let body: { error?: string; code?: string; retryAfter?: number } | null = null;
  try {
    body = JSON.parse(xhr.responseText);
  } catch {
    // algunos errores no traen JSON — se cae al mensaje generico
  }

  const headerRetry = Number(xhr.getResponseHeader('Retry-After'));
  return new ApiError(body?.error ?? 'Ocurrió un error inesperado. Intentá de nuevo.', xhr.status, {
    code: body?.code,
    retryAfter: body?.retryAfter ?? (Number.isFinite(headerRetry) && headerRetry > 0 ? headerRetry : undefined),
  });
}

/**
 * POST que devuelve un `text/event-stream`. La promesa se resuelve cuando el
 * servidor cierra el stream; lo que haya adentro lo interpreta el llamador a
 * traves de `onEvent`.
 */
export function postEventStream(path: string, options: EventStreamOptions): Promise<void> {
  const { token, body, onEvent } = options;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${resolveApiBaseUrl()}${path}`);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('Accept', 'text/event-stream');
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    let consumed = 0;
    let buffer = '';
    let settled = false;

    const finish = (error?: ApiError) => {
      if (settled) return;
      settled = true;
      clearTimeout(watchdog);
      if (error) reject(error);
      else resolve();
    };

    let watchdog: ReturnType<typeof setTimeout>;
    const resetWatchdog = () => {
      clearTimeout(watchdog);
      watchdog = setTimeout(() => {
        xhr.abort();
        finish(new ApiError('Se cortó la conexión con el servidor. Probá de nuevo.'));
      }, STALL_TIMEOUT_MS);
    };
    resetWatchdog();

    xhr.onprogress = () => {
      resetWatchdog();
      // Un error del servidor viene como JSON, no como stream: se lo deja para
      // `onload`, que ya tiene el cuerpo entero para parsear.
      if (xhr.status < 200 || xhr.status >= 300) return;
      buffer += xhr.responseText.slice(consumed);
      consumed = xhr.responseText.length;
      buffer = drainEvents(buffer, onEvent);
    };

    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        finish(errorFromResponse(xhr));
        return;
      }
      // El ultimo pedazo puede no haber pasado por onprogress.
      buffer += xhr.responseText.slice(consumed);
      consumed = xhr.responseText.length;
      drainEvents(`${buffer}\n\n`, onEvent);
      finish();
    };

    xhr.onerror = () => finish(new ApiError('No pudimos conectarnos con el servidor. Revisá tu conexión e intentá de nuevo.'));
    xhr.ontimeout = () => finish(new ApiError('El servidor tardó demasiado en responder. Probá de nuevo.'));

    xhr.send(body === undefined ? null : JSON.stringify(body));
  });
}
