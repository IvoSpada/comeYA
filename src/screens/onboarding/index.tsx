import { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { radii, spacing } from '@/lib/theme/tokens';
import { SLIDES, type OnboardingSlide } from './slides';

interface OnboardingProps {
  /** Se llama una sola vez, al terminar o saltear; el que navega es el caller. */
  onFinish: () => void;
}

/**
 * Tutorial de bienvenida: se muestra una única vez, justo después de que la
 * persona se registra (ver lib/onboarding/onboarding-store). Tres pantallas y
 * siempre salteable — nadie debería quedar trabado en un tutorial.
 */
export function Onboarding({ onFinish }: OnboardingProps) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList<OnboardingSlide>>(null);
  const [index, setIndex] = useState(0);

  const isLast = index === SLIDES.length - 1;

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      // Se calcula en onScroll y no en onMomentumScrollEnd porque en web el
      // scroll con snap no siempre dispara el evento de momentum.
      const next = Math.round(event.nativeEvent.contentOffset.x / width);
      setIndex((current) => (next !== current && next >= 0 && next < SLIDES.length ? next : current));
    },
    [width]
  );

  const handleNext = () => {
    if (isLast) {
      onFinish();
      return;
    }
    const next = index + 1;
    listRef.current?.scrollToIndex({ index: next, animated: true });
    setIndex(next);
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        {isLast ? null : <Button label="Saltar" variant="ghost" onPress={onFinish} accessibilityHint="Ir directo a la app" />}
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(slide) => slide.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        // scrollToIndex necesita el ancho de antemano, y las slides miden
        // exactamente el viewport.
        getItemLayout={(_, itemIndex) => ({ length: width, offset: width * itemIndex, index: itemIndex })}
        renderItem={({ item }) => <Slide slide={item} width={width} />}
      />

      <View style={styles.footer}>
        <View style={styles.dots}>
          {SLIDES.map((slide, dotIndex) => (
            <View key={slide.key} style={[styles.dot, dotIndex === index && styles.dotActive]} />
          ))}
        </View>
        <Button
          label={isLast ? 'Empezar a cocinar' : 'Siguiente'}
          onPress={handleNext}
          size="lg"
          fullWidth
          icon={isLast ? 'restaurant-outline' : undefined}
        />
      </View>
    </Screen>
  );
}

function Slide({ slide, width }: { slide: OnboardingSlide; width: number }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={[styles.slide, { width }]}>
      <View style={styles.iconBadge}>
        <Ionicons name={slide.icon} size={36} color={colors.primary} />
      </View>
      <Text variant="display" align="center" style={styles.title}>
        {slide.title}
      </Text>
      <Text variant="body" color={colors.inkMuted} align="center" style={styles.description}>
        {slide.description}
      </Text>
      <View style={styles.bullets}>
        {slide.bullets.map((bullet) => (
          <View key={bullet.text} style={styles.bullet}>
            <View style={styles.bulletIcon}>
              <Ionicons name={bullet.icon} size={16} color={colors.accent} />
            </View>
            <Text variant="body" style={styles.bulletText}>
              {bullet.text}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  topBar: { minHeight: 56, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: spacing.lg },
  slide: { alignItems: 'center', paddingHorizontal: spacing['3xl'], paddingTop: spacing.lg },
  iconBadge: {
    width: 76,
    height: 76,
    borderRadius: radii.pill,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing['2xl'],
  },
  title: { maxWidth: 320 },
  description: { maxWidth: 340, marginTop: spacing.md },
  bullets: { alignSelf: 'stretch', maxWidth: 420, width: '100%', marginTop: spacing['2xl'], gap: spacing.md },
  bullet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  bulletIcon: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: c.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bulletText: { flex: 1 },
  footer: { paddingHorizontal: spacing['3xl'], paddingTop: spacing.lg, paddingBottom: spacing.xl, gap: spacing.lg },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: radii.pill, backgroundColor: c.border },
  dotActive: { width: 22, backgroundColor: c.primary },
}));
