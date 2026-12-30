import { useCallback, useState } from 'react';
import { I18nManager } from 'react-native';
import { cancelAnimation, useReducedMotion, useSharedValue, withSpring, withTiming,
  type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { easeOut, feedback } from './motion';
import { swipeDestination, type SwipeRelease } from './swipeNavigation';

export function useSwipePages(count: number, width: SharedValue<number>) {
  const axis = I18nManager.isRTL ? 1 : -1;
  const reducedMotion = useReducedMotion();
  const [page, setPage] = useState(0);
  const position = useSharedValue(0);
  const target = useSharedValue(0);
  const dragStart = useSharedValue(0);
  const lastPage = count - 1;

  const reportPage = useCallback((next: number) => {
    setPage(next);
    feedback('select');
  }, []);

  function start() {
    'worklet';
    cancelAnimation(position);
    dragStart.set(position.get());
  }

  function drag(translationX: number) {
    'worklet';
    const next = dragStart.get() + axis * translationX / Math.max(1, width.get());
    const limit = Math.max(0, Math.min(lastPage, next));
    position.set(limit + Math.max(-0.15, Math.min(0.15, (next - limit) * 0.2)));
  }

  function finish(release: SwipeRelease) {
    'worklet';
    const pageWidth = Math.max(1, width.get());
    const next = swipeDestination(target.get(), lastPage, pageWidth, axis, release);
    if (next !== target.get()) {
      target.set(next);
      scheduleOnRN(reportPage, next);
    }
    position.set(reducedMotion ? next : withSpring(next, {
      velocity: release.canceled ? 0 : axis * release.velocityX / pageWidth,
      stiffness: 390, damping: 36, overshootClamping: true,
    }));
  }

  const select = useCallback((next: number, animated = true) => {
    scheduleOnUI(() => {
      'worklet';
      if (next !== target.get()) {
        target.set(next);
        scheduleOnRN(reportPage, next);
      }
      position.set(animated && !reducedMotion ? withTiming(next, { duration: 185, easing: easeOut }) : next);
    });
  }, [position, reducedMotion, reportPage, target]);

  return { page, position, target, start, drag, finish, select };
}
