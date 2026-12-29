import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cubicBezier, Easing, FadeInDown, FadeOut, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

export const easeOut = Easing.bezier(0.23, 1, 0.32, 1);
const pressEaseOut = cubicBezier(0.23, 1, 0.32, 1);
export const noticeIn = FadeInDown.withInitialValues({ transform: [{ translateY: 8 }] })
  .duration(180).easing(easeOut).reduceMotion(ReduceMotion.System);
export const noticeOut = FadeOut.duration(120).easing(easeOut).reduceMotion(ReduceMotion.System);

export function feedback(kind: 'confirm' | 'select') {
  void Promise.resolve().then(() => kind === 'confirm'
    ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    : Haptics.selectionAsync()).catch(() => {});
}

export function TapScale({ children, surface, ...props }: Omit<PressableProps, 'children'> & {
  children: ReactNode;
  surface: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  return (
    <Pressable pressRetentionOffset={16} {...props}>
      {({ pressed }) => {
        const pressStyle = {
          opacity: props.disabled ? 0.45 : reduce && pressed ? 0.75 : 1,
          transform: [{ scale: !reduce && pressed ? 0.97 : 1 }],
          transitionProperty: 'transform',
          transitionDuration: reduce ? 0 : 120,
          transitionTimingFunction: pressEaseOut,
        };
        return <Animated.View style={[surface, pressStyle]}>{children}</Animated.View>;
      }}
    </Pressable>
  );
}
