import { themedStyles } from './theme';
import { useEffect } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Expense } from './ledger';
import { easeOut, noticeIn, noticeOut } from './motion';
import { amount } from './presentation';

export type Notice = { message: string; expense?: Expense };

export function ActivityNotice({ notice, saving, onUndo, onDismiss }: {
  notice: Notice;
  saving: boolean;
  onUndo: (expense: Expense) => void;
  onDismiss: (notice: Notice) => void;
}) {
  const { styles } = useStyles();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const offset = useSharedValue(0);
  const dragStart = useSharedValue(0);
  const dismissing = useSharedValue(false);
  const { message, expense } = notice;
  const dismiss = () => onDismiss(notice);

  useEffect(() => {
    offset.set(0);
    dismissing.set(false);
  }, [notice, offset, dismissing]);

  const swipe = usePanGesture({
    activeOffsetX: [-10, 10],
    failOffsetY: [-12, 12],
    maxPointers: 1,
    onActivate: () => {
      'worklet';
      if (dismissing.get()) return;
      cancelAnimation(offset);
      dragStart.set(offset.get());
    },
    onUpdate: ({ translationX }) => {
      'worklet';
      if (!reduced && !dismissing.get()) offset.set(dragStart.get() + translationX);
    },
    onDeactivate: ({ canceled, translationX, translationY, velocityX }) => {
      'worklet';
      if (dismissing.get()) return;
      const distance = Math.abs(translationX);
      const direction = Math.sign(translationX);
      const longSwipe = distance >= Math.min(96, width * 0.25);
      const flick = distance >= 20 && velocityX * direction >= 600;
      if (canceled || distance < Math.abs(translationY) * 1.25 || (!longSwipe && !flick)) {
        if (!reduced) offset.set(withSpring(0, { duration: 300, dampingRatio: 1 }));
        return;
      }
      dismissing.set(true);
      if (reduced) {
        scheduleOnRN(dismiss);
      } else {
        offset.set(withTiming(direction * width, { duration: 155, easing: easeOut }, (finished) => {
          if (finished) scheduleOnRN(dismiss);
        }));
      }
    },
  });
  const dragStyle = useAnimatedStyle(() => {
    const x = offset.get();
    return { transform: [{ translateX: x }], opacity: Math.max(0, 1 - Math.abs(x) / width) };
  });

  return (
    <Animated.View pointerEvents="box-none" entering={noticeIn} exiting={noticeOut} style={styles.container}>
      <GestureDetector gesture={swipe}>
        <Animated.View collapsable={false} style={[styles.notice, dragStyle]}>
          <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>
          {expense && (
            <Pressable accessibilityRole="button" accessibilityLabel={`Undo ${expense.kind} of ${amount(expense.cents)}`}
              disabled={saving} onPress={() => onUndo(expense)}
              style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
              <Text style={styles.undo}>Undo</Text>
            </Pressable>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss message" onPress={dismiss}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Text style={styles.close}>×</Text>
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

const useStyles = themedStyles((colors) => ({
  container: { position: 'absolute', left: 0, right: 0, bottom: 8, alignItems: 'center', paddingHorizontal: 14 },
  notice: { width: '100%', maxWidth: 496, backgroundColor: colors.hero, borderRadius: 16,
    flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 2 },
  message: { color: colors.onHero, fontSize: 14, fontWeight: '600', paddingVertical: 8, flex: 1 },
  button: { minWidth: 44, minHeight: 48, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
  pressed: { opacity: 0.8 },
  undo: { color: colors.heroAccent, fontSize: 15, fontWeight: '700' },
  close: { color: colors.onHero, fontSize: 22 },
}));
