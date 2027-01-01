import { themedStyles } from './theme';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { dialogBackdropIn, dialogCardIn, easeOut } from './motion';

const detailIn = FadeIn.duration(140).easing(easeOut).reduceMotion(ReduceMotion.System);

export function DialogBody({ children, layout, card, bounces = true, footer, panel }: {
  children: ReactNode;
  layout: StyleProp<ViewStyle>;
  card: StyleProp<ViewStyle>;
  bounces?: boolean;
  footer?: ReactNode;
  panel?: { header: ReactNode; detail: ReactNode; compact?: ReactNode };
}) {
  const { styles } = useStyles();
  const compact = panel?.compact;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.body}>
      <Animated.View accessible={false} pointerEvents="none" style={styles.backdrop} entering={dialogBackdropIn} />
      {panel ? (
        <View style={[layout, styles.footerLayout]}>
          <View accessibilityElementsHidden={!!compact}
            importantForAccessibility={compact ? 'no-hide-descendants' : 'auto'} pointerEvents={compact ? 'none' : 'auto'}
            style={[styles.panelSlot, !!compact && styles.hidden]}>
            <Animated.View accessibilityViewIsModal style={[card, styles.panel]} entering={dialogCardIn}>
              {panel.header}
              <View style={styles.panes}>
                <View style={styles.panes} pointerEvents={panel.detail ? 'none' : 'auto'}
                  accessibilityElementsHidden={!!panel.detail}
                  importantForAccessibility={panel.detail ? 'no-hide-descendants' : 'auto'}>
                  <ScrollView contentContainerStyle={styles.panelContent} keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag" bounces={bounces}>
                    {children}
                  </ScrollView>
                  {footer && <View style={styles.panelFooter}>{footer}</View>}
                </View>
                {panel.detail && (
                  <View style={styles.detail}>
                    <Animated.View style={styles.panes} entering={detailIn}>
                      <ScrollView contentContainerStyle={styles.detailContent}
                        keyboardShouldPersistTaps="handled" bounces={bounces}>
                        {panel.detail}
                      </ScrollView>
                    </Animated.View>
                  </View>
                )}
              </View>
            </Animated.View>
          </View>
          {compact && (
            <ScrollView style={styles.compact} contentContainerStyle={styles.compactLayout}
              keyboardShouldPersistTaps="handled" bounces={bounces}>
              <Animated.View accessibilityViewIsModal style={[card, styles.compactCard]} entering={detailIn}>
                {compact}
              </Animated.View>
            </ScrollView>
          )}
        </View>
      ) : footer ? (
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
  panelSlot: { flex: 1, width: '100%', alignItems: 'center' },
  panel: { flex: 1, padding: 0, gap: 0, overflow: 'hidden' },
  panes: { flex: 1 },
  panelContent: { padding: 16, gap: 14 },
  panelFooter: { paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line },
  detail: { ...StyleSheet.absoluteFill, backgroundColor: colors.surface },
  detailContent: { padding: 16, gap: 16 },
  hidden: { opacity: 0 },
  compact: { ...StyleSheet.absoluteFill },
  compactLayout: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 12,
    alignItems: 'center', justifyContent: 'center' },
  compactCard: { maxWidth: 370, padding: 16, gap: 12 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
}));
