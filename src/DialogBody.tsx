import { themedStyles } from './theme';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { dialogBackdropIn, dialogCardIn } from './motion';

export function DialogBody({ children, layout, card, bounces = true, footer }: {
  children: ReactNode;
  layout: StyleProp<ViewStyle>;
  card: StyleProp<ViewStyle>;
  bounces?: boolean;
  footer?: ReactNode;
}) {
  const { styles } = useStyles();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.body}>
      <Animated.View accessible={false} pointerEvents="none" style={styles.backdrop} entering={dialogBackdropIn} />
      {footer ? (
        <View style={[layout, styles.footerLayout]}>
          <Animated.View accessibilityViewIsModal style={[card, styles.scrollCard]} entering={dialogCardIn}>
            <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled" bounces={bounces}>
              {children}
            </ScrollView>
            {footer}
          </Animated.View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={layout} keyboardShouldPersistTaps="handled" bounces={bounces}>
          <Animated.View accessibilityViewIsModal style={card} entering={dialogCardIn}>
            {children}
          </Animated.View>
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const useStyles = themedStyles((colors) => ({
  body: { flex: 1 },
  footerLayout: { flex: 1 },
  scrollCard: { flexShrink: 1, maxHeight: '100%' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  scrollContent: { gap: 8 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
}));
