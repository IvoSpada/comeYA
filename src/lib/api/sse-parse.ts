/**
 * Parseo del formato SSE. Aparte del transporte a propósito: es la parte con
 * más forma de romperse (un evento partido justo en la mitad entre dos pedazos
 * de red) y así se puede ejercitar sola, sin fingir una respuesta HTTP.
 */

/** Los eventos van separados por una línea en blanco. Se tolera CRLF. */
const EVENT_SEPARATOR = /\r?\n\r?\n/;

/**
 * Saca de `buffer` todos los eventos completos, se los pasa a `onEvent` en
 * orden, y devuelve lo que quedó a medias — que se completa con el próximo
 * pedazo que llegue.
 */
export function drainEvents(buffer: string, onEvent: (event: Record<string, unknown>) => void): string {
  const parts = buffer.split(EVENT_SEPARATOR);
  // El último trozo no terminó en línea en blanco: todavía está llegando.
  const tail = parts.pop() ?? '';

  for (const part of parts) {
    const data = part
      .split(/\r?\n/)
      // Las líneas que arrancan con ':' son comentarios (el keepalive del
      // servidor) y no traen nada que parsear.
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice('data:'.length).trimStart())
      .join('\n');

    if (!data) continue;
    try {
      const parsed: unknown = JSON.parse(data);
      if (parsed && typeof parsed === 'object') onEvent(parsed as Record<string, unknown>);
    } catch {
      // Un evento ilegible no puede tumbar el stream: se descarta y se sigue.
    }
  }

  return tail;
}
