import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { dialogBackdropIn, dialogCardIn } from './motion';

export function DialogBody({ children, layout, card, bounces = true }: {
  children: ReactNode;
  layout: StyleProp<ViewStyle>;
  card: StyleProp<ViewStyle>;
  bounces?: boolean;
}) {
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.body}>
      <Animated.View accessible={false} pointerEvents="none" style={styles.backdrop} entering={dialogBackdropIn} />
      <ScrollView contentContainerStyle={layout} keyboardShouldPersistTaps="handled" bounces={bounces}>
        <Animated.View accessibilityViewIsModal style={card} entering={dialogCardIn}>
          {children}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#14241BBB' },
});
