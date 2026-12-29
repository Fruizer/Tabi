import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

export const noticeIn = FadeIn.duration(110).reduceMotion(ReduceMotion.System);
export const noticeOut = FadeOut.duration(90).reduceMotion(ReduceMotion.System);
export const easeOut = Easing.bezier(0.23, 1, 0.32, 1);
export const dialogDuration = 180;
export const dialogBackdropIn = FadeIn.duration(145).easing(easeOut).reduceMotion(ReduceMotion.System);
export const dialogCardIn = FadeInDown
  .withInitialValues({ transform: [{ translateY: 12 }] })
  .duration(dialogDuration).easing(easeOut).reduceMotion(ReduceMotion.System);

export function feedback(kind: 'confirm' | 'select') {
  void Promise.resolve().then(() => kind === 'confirm'
    ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    : Haptics.selectionAsync()).catch(() => {});
}

export function PressFeedback({ children, surface, ...props }: Omit<PressableProps, 'children'> & {
  children: ReactNode;
  surface: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  return (
    <Pressable pressRetentionOffset={16} {...props}>
      {({ pressed }) => (
        <Animated.View style={[surface, {
          opacity: props.disabled ? 0.45 : pressed ? (reduced ? 0.75 : 0.88) : 1,
          transform: [{ scale: !reduced && pressed && !props.disabled ? 0.97 : 1 }],
          transitionProperty: 'transform',
          transitionDuration: reduced ? 0 : pressed ? 100 : 125,
          transitionTimingFunction: 'ease-out',
        }]}>{children}</Animated.View>
      )}
    </Pressable>
  );
}
