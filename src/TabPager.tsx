import { useCallback, type ReactNode } from 'react';
import { I18nManager, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useTodayCarousel } from './BalanceCarousel';
import { tabOrder, type Tab } from './TabiUI';
import { useSwipePages } from './useSwipePages';

const rtl = I18nManager.isRTL;
const tabCount = tabOrder.length;

export function useTabPager(hasCarousel: boolean) {
  const width = useSharedValue(0);
  const cardSwipe = useSharedValue(false);
  const tabs = useSwipePages(tabCount, width);
  const carousel = useTodayCarousel();
  const { position, target, start, drag, finish, select } = tabs;
  const { containsTouch, start: startCard, drag: dragCard, finish: finishCard } = carousel;

  const swipe = usePanGesture({
    activeOffsetX: [-9, 9],
    failOffsetY: [-12, 12],
    maxPointers: 1,
    onBegin: ({ y }) => {
      'worklet';
      const todayVisible = target.get() === 0 && Math.abs(position.get()) < 0.015;
      cardSwipe.set(hasCarousel && todayVisible && containsTouch(y));
    },
    onActivate: () => {
      'worklet';
      if (cardSwipe.get()) startCard();
      else start();
    },
    onUpdate: ({ translationX }) => {
      'worklet';
      if (cardSwipe.get()) dragCard(translationX);
      else drag(translationX);
    },
    onDeactivate: (event) => {
      'worklet';
      if (cardSwipe.get()) finishCard(event);
      else finish(event);
    },
  });

  const goToTab = useCallback((tab: Tab, animated = false) => {
    select(tabOrder.indexOf(tab), animated);
  }, [select]);

  return { tab: tabOrder[tabs.page], position, width, swipe, goToTab, carousel };
}

export function TabPager({ navigation, pages }: {
  navigation: ReturnType<typeof useTabPager>;
  pages: Record<Tab, ReactNode>;
}) {
  const { tab, position, width, swipe } = navigation;
  const slide = useAnimatedStyle(() => {
    const viewportWidth = width.get();
    const offset = rtl ? tabCount - 1 - position.get() : position.get();
    return {
      opacity: viewportWidth > 0 ? 1 : 0,
      transform: [{ translateX: -offset * viewportWidth }],
    };
  });

  return (
    <GestureDetector gesture={swipe}>
      <View collapsable={false} style={styles.viewport}
        onLayout={({ nativeEvent }) => width.set(nativeEvent.layout.width)}>
        <Animated.View style={[styles.track, slide]}>
          {tabOrder.map((item) => (
            <View key={item} style={styles.page} accessibilityElementsHidden={item !== tab}
              importantForAccessibility={item === tab ? 'auto' : 'no-hide-descendants'}
              pointerEvents={item === tab ? 'auto' : 'none'}>
              {pages[item]}
            </View>
          ))}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  viewport: { flex: 1, overflow: 'hidden', direction: 'ltr' },
  track: { flex: 1, width: `${tabCount * 100}%`, flexDirection: rtl ? 'row-reverse' : 'row' },
  page: { width: `${100 / tabCount}%`, direction: rtl ? 'rtl' : 'ltr' },
});
