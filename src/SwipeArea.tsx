import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';

export function SwipeArea({ children, previous = true, next = true, onSwipe }: {
  children: ReactNode;
  previous?: boolean;
  next?: boolean;
  onSwipe: (direction: -1 | 1) => void;
}) {
  const swipe = usePanGesture({
    enabled: previous || next,
    activeOffsetX: previous && next ? [-18, 18] : previous ? 18 : -18,
    failOffsetY: [-14, 14],
    maxPointers: 1,
    onDeactivate: ({ canceled, translationX, translationY, velocityX }) => {
      'worklet';
      const distance = Math.abs(translationX);
      if (canceled || distance < Math.abs(translationY) * 1.25) return;

      const flick = distance >= 24 && velocityX * Math.sign(translationX) >= 650;
      if (distance < 56 && !flick) return;

      const direction = translationX < 0 ? 1 : -1;
      if (direction === 1 ? next : previous) scheduleOnRN(onSwipe, direction);
    },
  });
  return (
    <GestureDetector gesture={swipe}>
      <View collapsable={false} style={styles.area}>{children}</View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ area: { flex: 1 } });
