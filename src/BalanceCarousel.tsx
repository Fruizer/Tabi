import { useCallback, useState, type ReactNode } from 'react';
import { I18nManager, Pressable, View } from 'react-native';
import { usePanGesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, interpolateColor, useAnimatedScrollHandler, useAnimatedStyle,
  useReducedMotion, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { easeOut, feedback } from './motion';
import { themedStyles } from './theme';

const pages = ['Free to spend', 'Ipon'] as const;
const rtl = I18nManager.isRTL;
const direction = rtl ? 1 : -1;
const dotTargetSize = 44;
const pillWidth = 19;
const dotWidth = 7;

export function useTodayCarousel(onTabSwipe?: (direction: -1 | 1) => void) {
  const reducedMotion = useReducedMotion();
  const [page, setPage] = useState(0);
  const bounds = useSharedValue({ top: 0, bottom: 0, width: 0 });
  const scrollY = useSharedValue(0);
  const draggingCard = useSharedValue(false);
  const position = useSharedValue(0);
  const start = useSharedValue(0);
  const target = useSharedValue(0);

  const reportPage = useCallback((next: number) => {
    setPage(next);
    feedback('select');
  }, []);

  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => {
    scrollY.set(contentOffset.y);
  });

  const swipe = usePanGesture({
    enabled: !!onTabSwipe,
    activeOffsetX: [-9, 9],
    failOffsetY: [-12, 12],
    maxPointers: 1,
    onBegin: ({ y }) => {
      'worklet';
      const origin = y + scrollY.get();
      const { top, bottom, width } = bounds.get();
      draggingCard.set(width > 0 && origin >= top && origin < bottom);
    },
    onActivate: () => {
      'worklet';
      if (!draggingCard.get()) return;
      cancelAnimation(position);
      start.set(position.get());
    },
    onUpdate: ({ translationX }) => {
      'worklet';
      if (!draggingCard.get()) return;
      const next = start.get() + direction * translationX / Math.max(1, bounds.get().width);
      const limit = Math.max(0, Math.min(1, next));
      position.set(limit + Math.max(-0.15, Math.min(0.15, (next - limit) * 0.2)));
    },
    onDeactivate: ({ canceled, translationX, translationY, velocityX }) => {
      'worklet';
      const distance = Math.abs(translationX);
      const flick = distance >= 14 && velocityX * Math.sign(translationX) >= 500;

      if (!draggingCard.get()) {
        const next = translationX < 0 ? 1 : -1;
        if (!canceled && onTabSwipe && distance >= Math.abs(translationY) * 1.15
          && (distance >= 36 || flick) && next === (rtl ? -1 : 1)) {
          scheduleOnRN(onTabSwipe, next);
        }
        return;
      }

      const cardWidth = Math.max(1, bounds.get().width);
      const turnPage = distance >= Math.min(76, cardWidth * 0.27) || flick;
      const next = canceled ? target.get()
        : turnPage ? Number(direction * translationX > 0) : Number(position.get() >= 0.5);
      if (next !== target.get()) {
        target.set(next);
        scheduleOnRN(reportPage, next);
      }
      position.set(reducedMotion ? next : withSpring(next, {
        velocity: canceled ? 0 : direction * velocityX / cardWidth,
        stiffness: 390, damping: 36, overshootClamping: true,
      }));
    },
  });

  function selectPage(next: number) {
    scheduleOnUI(() => {
      'worklet';
      if (next === target.get()) return;
      target.set(next);
      position.set(reducedMotion ? next : withTiming(next, { duration: 180, easing: easeOut }));
      scheduleOnRN(reportPage, next);
    });
  }

  return { page, position, bounds, selectPage, onScroll, swipe };
}

export function BalanceCarousel({ balance, ipon, carousel }: {
  balance: ReactNode;
  ipon: ReactNode;
  carousel: ReturnType<typeof useTodayCarousel>;
}) {
  const { styles } = useStyles();
  const { page, position, bounds, selectPage } = carousel;
  const slide = useAnimatedStyle(() => {
    const width = bounds.get().width;
    return {
      opacity: width > 0 ? 1 : 0,
      transform: [{ translateX: -(rtl ? 1 - position.get() : position.get()) * width }],
    };
  });

  return (
    <View onLayout={({ nativeEvent: { layout } }) => {
      bounds.set({ top: layout.y, bottom: layout.y + layout.height, width: layout.width });
    }}>
      <View style={styles.viewport}>
        <Animated.View style={[styles.track, slide]}>
          {[balance, ipon].map((card, index) => (
            <View key={pages[index]} style={styles.page} pointerEvents={index === page ? 'auto' : 'none'}
              accessibilityElementsHidden={index !== page}
              importantForAccessibility={index === page ? 'auto' : 'no-hide-descendants'}>
              {card}
            </View>
          ))}
        </Animated.View>
      </View>
      <View accessibilityRole="tabbar" accessibilityLabel="Today balance cards" style={styles.dots}>
        {pages.map((label, index) => (
          <BalanceDot key={label} label={label} index={index} position={position}
            selected={index === page} onPress={() => selectPage(index)} />
        ))}
      </View>
    </View>
  );
}

function BalanceDot({ label, index, position, selected, onPress }: {
  label: string;
  index: number;
  position: SharedValue<number>;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, styles } = useStyles();
  const { outline, accent } = colors;
  const shape = useAnimatedStyle(() => {
    const progress = Math.max(0, Math.min(1, position.get()));
    const active = 1 - Math.abs(index - progress);
    return {
      backgroundColor: interpolateColor(active, [0, 1], [outline, accent]),
      width: dotWidth + (pillWidth - dotWidth) * active,
    };
  });

  return (
    <Pressable accessibilityRole="tab" accessibilityLabel={label}
      accessibilityState={{ selected }} onPress={onPress} style={styles.dotTarget}>
      <Animated.View pointerEvents="none" importantForAccessibility="no" style={[styles.dot, shape]} />
    </Pressable>
  );
}

const useStyles = themedStyles((colors) => ({
  viewport: { overflow: 'hidden', direction: 'ltr', borderRadius: 24 },
  track: { width: '200%', flexDirection: rtl ? 'row-reverse' : 'row' },
  page: { width: '50%', direction: rtl ? 'rtl' : 'ltr' },
  dots: { flexDirection: 'row', alignSelf: 'center' },
  dotTarget: { width: dotTargetSize, height: dotTargetSize, alignItems: 'center', justifyContent: 'center' },
  dot: { height: dotWidth, width: dotWidth, borderRadius: dotWidth / 2, backgroundColor: colors.outline },
}));
