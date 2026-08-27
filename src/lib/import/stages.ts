import type { Ionicons } from '@expo/vector-icons';
import type { ImportStageEvent, ImportStageId } from '@/lib/api/recipes';

/**
 * Los pasos del import, con el texto que ve la persona.
 *
 * El backend manda ids (`cobalt`, `ai_processing`…) y el texto vive acá: así se
 * puede mejorar la redacción sin volver a deployar el Worker, y un id que esta
 * versión no conozca simplemente no se dibuja en vez de romper la pantalla.
 */
export interface ImportStageInfo {
  id: ImportStageId;
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
}

export const IMPORT_STAGES: readonly ImportStageInfo[] = [
  {
    id: 'cobalt',
    title: 'Abriendo el video',
    description: 'Cobalt descompone el posteo y encuentra el archivo de video.',
    icon: 'link-outline',
  },
  {
    id: 'download',
    title: 'Descargando el video',
    description: 'Nos traemos el archivo para poder analizarlo.',
    icon: 'cloud-download-outline',
  },
  {
    id: 'ai_upload',
    title: 'Subiéndoselo a la IA',
    description: 'El video viaja a Gemini, que es quien lo mira.',
    icon: 'cloud-upload-outline',
  },
  {
    id: 'ai_processing',
    title: 'Gemini está viendo el video',
    description: 'Mira la imagen y escucha el audio. Es el paso más largo.',
    icon: 'eye-outline',
  },
  {
    id: 'ai_analyze',
    title: 'Armando la receta',
    description: 'Gemini escribe ingredientes, pasos y tiempos.',
    icon: 'sparkles-outline',
  },
  {
    id: 'saving',
    title: 'Guardando en tu recetario',
    description: 'La receta se suma a la base de datos.',
    icon: 'server-outline',
  },
];

/** Posición del paso en la lista, o -1 si esta versión no lo conoce. */
export function stageIndex(id: ImportStageId | null): number {
  if (!id) return -1;
  return IMPORT_STAGES.findIndex((stage) => stage.id === id);
}

/**
 * Cuánto del proceso va, de 0 a 1.
 *
 * No es tiempo real, es "cuántos pasos de los seis se completaron": el import
 * dura entre 15s y 50s según el video y no hay forma honesta de estimar
 * segundos. Adentro de un paso que reintenta (el poll de Gemini) se interpola
 * con la vuelta actual, y así la barra se mueve también durante el tramo largo
 * en vez de quedarse clavada.
 */
export function importProgressRatio(stage: ImportStageId | null, detail: ImportStageEvent | null): number {
  const index = stageIndex(stage);
  if (index < 0) return 0;

  const step = 1 / IMPORT_STAGES.length;
  const base = index * step;

  const attempt = detail?.attempt ?? 0;
  const attempts = detail?.attempts ?? 0;
  if (attempt > 0 && attempts > 1) {
    return base + Math.min((attempt - 1) / attempts, 1) * step;
  }
  return base;
}

/** 4404019 -> "4,2 MB". Con coma decimal, que es como se escribe acá. */
export function formatBytes(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1).replace('.', ',')} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * La línea que cambia sola dentro del paso activo: el peso del video, la vuelta
 * del poll, o el aviso de que se cambió de clave. Devuelve null cuando el paso
 * no tiene nada extra que contar.
 */
export function describeStageDetail(detail: ImportStageEvent | null): string | null {
  if (!detail) return null;

  if (detail.stage === 'ai_upload') {
    const size = detail.bytes ? formatBytes(detail.bytes) : null;
    // attempt > 1 significa que la clave anterior estaba saturada y el backend
    // derivó a otra. Sin decirlo, ese medio minuto extra parece un cuelgue.
    const retry = detail.attempt && detail.attempt > 1 ? `reintento con otra clave (${detail.attempt} de ${detail.attempts})` : null;
    return [size, retry].filter(Boolean).join(' · ') || null;
  }

  if (detail.stage === 'ai_processing' && detail.attempt && detail.attempts) {
    return `Consultando si ya terminó (${detail.attempt} de ${detail.attempts})`;
  }

  return null;
}
