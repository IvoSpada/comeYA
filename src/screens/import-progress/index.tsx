import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import {
  dismissImport,
  formatElapsed,
  startImport,
  useImport,
  useImportCooldown,
  useImportElapsed,
  useProgressViewer,
} from '@/lib/import/import-store';
import { IMPORT_STAGES, describeStageDetail, importProgressRatio, stageIndex } from '@/lib/import/stages';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing, minTapSize } from '@/lib/theme/tokens';
import { ProgressBar } from './progress-bar';
import { StageRow, type StageState } from './stage-row';

/** De dónde salió el video, para que la pantalla muestre algo reconocible. */
function describeSource(url: string): { icon: keyof typeof Ionicons.glyphMap; name: string; detail: string } {
  let host = '';
  let detail = url;
  try {
    const parsed = new URL(url);
    host = parsed.hostname.replace(/^www\./, '');
    detail = `${host}${parsed.pathname}`;
  } catch {
    // Un enlace que ni siquiera parsea se manda igual al backend, que es quien
    // decide si sirve. Acá se muestra crudo y listo.
  }

  if (host.includes('instagram')) return { icon: 'logo-instagram', name: 'Instagram', detail };
  if (host.includes('tiktok')) return { icon: 'logo-tiktok', name: 'TikTok', detail };
  if (host.includes('youtube') || host.includes('youtu.be')) return { icon: 'logo-youtube', name: 'YouTube', detail };
  return { icon: 'link-outline', name: host || 'Enlace', detail };
}

const TITLES = {
  running: 'Importando receta',
  done: 'Receta lista',
  error: 'No se pudo importar',
  idle: 'Importar receta',
} as const;

/**
 * El paso a paso de una importación, en vivo.
 *
 * No es dueña de nada: el estado vive en `import-store`, así que entrar, salir
 * y volver a entrar no interrumpe el proceso ni pierde el progreso. Es una
 * vista de un trabajo que corre por fuera de ella.
 */
export function ImportProgress() {
  const colors = useColors();
  const styles = useStyles();
  const { status, url, stage, detail, recipe, error } = useImport();
  const elapsed = useImportElapsed();
  const cooldown = useImportCooldown();

  // Mientras esta pantalla esté abierta, el avisador no repite el mismo
  // progreso en un toast por encima.
  useProgressViewer();

  const source = url ? describeSource(url) : null;
  const ratio = status === 'done' ? 1 : importProgressRatio(stage, detail);

  // Antes del primer evento (los primeros milisegundos) todavía no se sabe el
  // paso, pero el proceso ya arrancó: se marca el primero como activo en vez de
  // mostrar la lista entera en gris, que se lee como "no pasa nada".
  const activeIndex = status === 'running' ? Math.max(0, stageIndex(stage)) : -1;

  const stageState = (index: number): StageState => {
    if (status === 'done') return 'done';
    if (activeIndex < 0) return 'pending';
    if (index < activeIndex) return 'done';
    if (index === activeIndex) return 'active';
    return 'pending';
  };

  // Salir NO cancela el import: sigue corriendo y avisa cuando termina. Lo que
  // sí se limpia es un resultado ya visto, para no encontrarlo la próxima vez.
  const handleClose = () => {
    if (status !== 'running') dismissImport();
    router.back();
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={handleClose} accessibilityRole="button" accessibilityLabel="Volver" style={styles.backButton}>
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text variant="subtitle">{TITLES[status]}</Text>
        <View style={styles.backButton} />
      </View>

      {status === 'idle' ? (
        <EmptyState
          icon="videocam-outline"
          title="No hay ninguna importación en curso"
          description="Cuando importes una receta desde un video, el paso a paso aparece acá."
        >
          <Button label="Volver" onPress={handleClose} />
        </EmptyState>
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {source ? (
            <Card variant="flat" padding="md" style={styles.sourceCard}>
              <View style={styles.sourceIcon}>
                <Ionicons name={source.icon} size={20} color={colors.primary} />
              </View>
              <View style={styles.sourceText}>
                <Text variant="label">{source.name}</Text>
                <Text variant="caption" color={colors.inkMuted} numberOfLines={1}>
                  {source.detail}
                </Text>
              </View>
            </Card>
          ) : null}

          {status === 'running' ? (
            <View style={styles.progressBlock}>
              <View style={styles.progressRow}>
                <Text variant="title">{Math.round(ratio * 100)}%</Text>
                <View style={styles.elapsed}>
                  <Ionicons name="time-outline" size={14} color={colors.inkMuted} />
                  <Text variant="caption" color={colors.inkMuted}>
                    {formatElapsed(elapsed)}
                  </Text>
                </View>
              </View>
              <ProgressBar ratio={ratio} />
            </View>
          ) : null}

          {status === 'done' && recipe ? (
            <Card variant="raised" padding="lg" style={styles.resultCard}>
              <View style={[styles.resultIcon, styles.resultIconOk]}>
                <Ionicons name="checkmark" size={26} color={colors.accent} />
              </View>
              <Text variant="title" align="center">
                {recipe.title}
              </Text>
              <Text variant="caption" color={colors.inkMuted} align="center">
                Lista en {formatElapsed(elapsed)} · ya está en tu recetario
              </Text>
            </Card>
          ) : null}

          {status === 'error' ? (
            <Card variant="raised" padding="lg" style={styles.resultCard}>
              <View style={[styles.resultIcon, styles.resultIconError]}>
                <Ionicons name="alert" size={26} color={colors.danger} />
              </View>
              <Text variant="body" align="center">
                {error ?? 'No pudimos extraer la receta.'}
              </Text>
            </Card>
          ) : null}

          {/* En el error no se dibuja el paso a paso: los pasos que faltaban ya
              no van a pasar, y dejarlos en gris debajo del mensaje sólo tapa lo
              único que importa, que es qué hacer ahora. */}
          {status !== 'error' ? (
            <View style={styles.stages}>
              {IMPORT_STAGES.map((info, index) => (
                <StageRow
                  key={info.id}
                  info={info}
                  state={stageState(index)}
                  detail={describeStageDetail(detail)}
                  isLast={index === IMPORT_STAGES.length - 1}
                />
              ))}
            </View>
          ) : null}

          {status === 'running' ? (
            <View style={styles.hint}>
              <Ionicons name="information-circle-outline" size={18} color={colors.inkMuted} />
              <Text variant="caption" color={colors.inkMuted} style={styles.hintText}>
                Podés cerrar esta pantalla y seguir usando la app. Si la dejás en segundo plano, te avisamos con una
                notificación cuando la receta esté lista.
              </Text>
            </View>
          ) : null}
        </ScrollView>
      )}

      {status !== 'idle' ? (
        <View style={styles.footer}>
          {status === 'running' ? (
            <Button label="Seguir usando la app" variant="secondary" fullWidth onPress={handleClose} icon="arrow-back-outline" />
          ) : null}

          {status === 'done' && recipe ? (
            <>
              <Button
                label="Ver la receta"
                fullWidth
                size="lg"
                icon="restaurant-outline"
                onPress={() => router.replace(`/recipe/${recipe.id}`)}
              />
              <Button label="Listo" variant="ghost" fullWidth onPress={handleClose} />
            </>
          ) : null}

          {status === 'error' ? (
            <>
              <Button
                label={cooldown > 0 ? `Esperá ${formatElapsed(cooldown)} para reintentar` : 'Reintentar'}
                fullWidth
                size="lg"
                icon={cooldown > 0 ? 'hourglass-outline' : 'refresh-outline'}
                disabled={cooldown > 0 || !url}
                onPress={() => url && startImport(url)}
              />
              <Button label="Cerrar" variant="ghost" fullWidth onPress={handleClose} />
            </>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  backButton: { width: minTapSize, height: minTapSize, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.xl, paddingTop: spacing.md, gap: spacing.xl },
  sourceCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  sourceIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.primarySoft,
  },
  sourceText: { flex: 1 },
  progressBlock: { gap: spacing.sm },
  progressRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  elapsed: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingBottom: spacing.xs },
  resultCard: { alignItems: 'center', gap: spacing.sm },
  resultIcon: {
    width: 56,
    height: 56,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  resultIconOk: { backgroundColor: c.accentSoft },
  resultIconError: { backgroundColor: c.dangerSoft },
  stages: { paddingTop: spacing.xs },
  hint: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: c.surfaceMuted,
  },
  hintText: { flex: 1 },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: c.border,
    backgroundColor: c.background,
  },
}));
