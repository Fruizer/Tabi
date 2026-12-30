import type { ReactNode } from 'react';
import { I18nManager, Pressable, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue,
  type SharedValue } from 'react-native-reanimated';
import { isCarouselTouch } from './swipeNavigation';
import { themedStyles } from './theme';
import { useSwipePages } from './useSwipePages';

const pages = ['Free to spend', 'Ipon'] as const;
const rtl = I18nManager.isRTL;
const dotTargetSize = 44;
const pillWidth = 19;
const dotWidth = 7;

export function useTodayCarousel() {
  const width = useSharedValue(0);
  const bounds = useSharedValue({ top: 0, bottom: 0 });
  const scrollY = useSharedValue(0);
  const track = useSwipePages(pages.length, width);

  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => {
    scrollY.set(contentOffset.y);
  });

  function containsTouch(y: number) {
    'worklet';
    const { top, bottom } = bounds.get();
    return isCarouselTouch(y, scrollY.get(), top, bottom);
  }

  return { ...track, width, bounds, onScroll, containsTouch };
}

export function BalanceCarousel({ balance, ipon, carousel }: {
  balance: ReactNode;
  ipon: ReactNode;
  carousel: ReturnType<typeof useTodayCarousel>;
}) {
  const { styles } = useStyles();
  const { page, position, width, bounds, select } = carousel;
  const slide = useAnimatedStyle(() => {
    const cardWidth = width.get();
    return {
      opacity: cardWidth > 0 ? 1 : 0,
      transform: [{ translateX: -(rtl ? 1 - position.get() : position.get()) * cardWidth }],
    };
  });

  return (
    <View onLayout={({ nativeEvent: { layout } }) => {
      width.set(layout.width);
      bounds.set({ top: layout.y, bottom: layout.y + layout.height });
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
            selected={index === page} onPress={() => select(index)} />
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
