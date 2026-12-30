import { themedStyles } from './theme';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import type { Expense, Today } from './ledger';
import { amount } from './presentation';
import { ActivityRow } from './TabiUI';
import { dateFromKey, daysBetween } from './planning';
import { PressFeedback } from './motion';
import { IponCard } from './IponCard';
import { BalanceCarousel, useTodayCarousel } from './BalanceCarousel';

type Props = {
  date: string;
  today: Today | null;
  balance: number | null;
  freeToSpend: number | null;
  hasSetAsides: boolean;
  loading: boolean;
  saving: boolean;
  onLog: () => void;
  onPreview: () => void;
  onBalanceCheck: () => void;
  onBreakdown: () => void;
  onEdit: (expense: Expense) => void;
  onSetup: () => void;
  setupStep: 'allowance' | 'fare' | null;
  onSetupFare: () => void;
  onSkipSetup: () => void;
  onRetry: () => void;
  onNoSpend: (checked: boolean) => void;
  onAddBaon: () => void;
  onPace: () => void;
  onPockets: () => void;
  onIpon: () => void;
  onTabSwipe?: (direction: -1 | 1) => void;
  onRecap: () => void;
  campusAction: string | null;
  onCampus: () => void;
};

export function TodayView({
  date, today, balance, freeToSpend, hasSetAsides, loading, saving, onLog, onPreview,
  onBalanceCheck, onBreakdown, onEdit, onSetup, setupStep, onSetupFare, onSkipSetup,
  onRetry, onNoSpend, onAddBaon, onPace, onPockets, onIpon, onTabSwipe, onRecap,
  campusAction, onCampus,
}: Props) {
  const { colors, styles } = useStyles();
  const recent = today?.recent.slice(0, 3) ?? [];
  const disabled = loading || saving;
  const nextBaon = today?.period?.nextBaonOn;
  const days = nextBaon && today ? daysBetween(today.dateKey, nextBaon) : null;
  const gcash = today?.period?.gcashCents ?? 0;
  const carousel = useTodayCarousel(onTabSwipe);
  const paceLabel = nextBaon && days !== null
    ? days > 0
      ? `${amount(Math.floor(Math.max(0, freeToSpend ?? 0) / days))} a day until ${dateFromKey(nextBaon).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}`
      : days === 0 ? 'Next baon is due today' : 'Update your next baon date'
    : 'Set your next baon date';
  const wallet = (
    <View style={[styles.wallet, freeToSpend !== null && styles.walletSlide]}>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={styles.walletRing} />
      {freeToSpend === null ? (
        <>
          <Text style={styles.emptyTitle}>{today ? 'Set your allowance' : 'Your allowance'}</Text>
          <Text style={styles.walletSecondary}>
            {setupStep === 'allowance' ? 'Start with your baon, then choose which days you need pamasahe.'
              : today ? 'Enter how much baon you have to start.'
              : loading ? 'Opening your allowance…' : 'Couldn’t open your allowance.'}
          </Text>
          {(today || !loading) && (
            <Pressable
              accessibilityRole="button"
              disabled={disabled}
              onPress={today ? onSetup : onRetry}
              style={({ pressed }) => [styles.setup, pressed && styles.pressed]}
            >
              <Text style={styles.setupLabel}>{today ? 'Set allowance' : 'Try again'}</Text>
            </Pressable>
          )}
          {setupStep === 'allowance' && (
            <Pressable accessibilityRole="button" disabled={disabled} onPress={onSkipSetup} style={styles.skipOnWallet}>
              <Text style={styles.walletLinkLabel}>Skip setup</Text>
            </Pressable>
          )}
        </>
      ) : (
        <>
          <Pressable accessibilityRole="button" disabled={disabled} onPress={onBreakdown}
            accessibilityLabel={`Free to spend, ${amount(Math.max(0, freeToSpend))}. View breakdown`}
            style={({ pressed }) => pressed && styles.pressed}>
            <View style={styles.walletHeading}>
              <Text style={styles.walletLabel}>Free to spend</Text>
              <View style={styles.walletLink}>
                <Text style={styles.walletLinkLabel}>Breakdown</Text>
                <Ionicons name="chevron-forward" color={colors.heroAccent} size={13} importantForAccessibility="no" />
              </View>
            </View>
            <Text accessibilityLiveRegion="polite" adjustsFontSizeToFit numberOfLines={1} style={styles.walletAmount}>
              {amount(Math.max(0, freeToSpend))}
            </Text>
          </Pressable>
          {freeToSpend < 0 && (
            <Text style={styles.shortfall}>
              {amount(-freeToSpend)} {hasSetAsides ? 'short after set-asides' : 'over your allowance'}
            </Text>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel={`${paceLabel}. Edit next baon date`}
            disabled={disabled} onPress={onPace}
            style={({ pressed }) => [styles.pace, pressed && styles.pressed]}>
            <Ionicons name="calendar-outline" color={colors.heroAccent} size={17} importantForAccessibility="no" />
            <Text style={styles.paceLabel}>{paceLabel}</Text>
            <Ionicons name="chevron-forward" color={colors.heroMuted} size={15} importantForAccessibility="no" />
          </Pressable>
        </>
      )}
    </View>
  );

  return (
    <GestureDetector gesture={carousel.swipe}>
      <View collapsable={false} style={styles.scroll}>
        <Animated.ScrollView style={styles.scroll} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}
          scrollEventThrottle={16} onScroll={carousel.onScroll}>
          <View style={styles.brand}>
            <Image source={require('../assets/tabi-mark.png')} style={styles.brandMark}
              importantForAccessibility="no" />
            <View style={styles.brandCopy}>
              <Text accessibilityRole="header" style={styles.wordmark}>Tabi</Text>
              <Text style={styles.brandDate}>{date}</Text>
            </View>
          </View>
          {today && balance !== null ? (
            <BalanceCarousel carousel={carousel} balance={wallet} ipon={(
              <IponCard setAsides={today.setAsides} disabled={disabled} onPress={onIpon} hero />
            )} />
          ) : wallet}

          {setupStep === 'fare' && (
            <View style={styles.setupCard}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Set aside your pamasahe</Text>
              <Text style={styles.detailMeta}>Pick your usual school days and the total fare for a round trip.</Text>
              <View style={styles.setupActions}>
                <PressFeedback accessibilityRole="button" disabled={disabled} onPress={onSetupFare}
                  surface={styles.fareSetupButton}>
                  <Text style={styles.setupLabel}>Set school days</Text>
                </PressFeedback>
                <PressFeedback accessibilityRole="button" disabled={disabled} onPress={onSkipSetup}
                  surface={styles.skipButton}>
                  <Text style={styles.textButton}>Skip setup</Text>
                </PressFeedback>
              </View>
            </View>
          )}

          {balance !== null && (
            <View style={styles.mainActions}>
              <PressFeedback accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
                onPress={onLog} style={styles.logSlot} surface={styles.logButton}>
                <Ionicons name="add-outline" color={colors.onPrimary} size={22} importantForAccessibility="no" />
                <Text style={styles.logLabel}>Log an expense</Text>
              </PressFeedback>
              <PressFeedback accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
                onPress={onAddBaon} style={styles.baonSlot} surface={styles.baonButton}>
                <Ionicons name="download-outline" color={colors.accent} size={19} importantForAccessibility="no" />
                <Text style={styles.textButton}>Add baon</Text>
              </PressFeedback>
            </View>
          )}

          {balance !== null && (
            <View style={styles.tools}>
              <Pressable accessibilityRole="button" disabled={disabled} onPress={onPreview}
                style={({ pressed }) => [styles.tool, pressed && styles.pressed]}>
                <Ionicons name="calculator-outline" color={colors.accent} size={17} importantForAccessibility="no" />
                <Text style={styles.textButton}>Kaya pa ba?</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={disabled} onPress={onBalanceCheck}
                style={({ pressed }) => [styles.tool, pressed && styles.pressed]}>
                <Ionicons name="wallet-outline" color={colors.accent} size={17} importantForAccessibility="no" />
                <Text style={styles.textButton}>Balance check</Text>
              </Pressable>
            </View>
          )}

          {balance !== null && (campusAction || gcash !== 0) && (
            <View style={styles.todayDetails}>
              {campusAction && (
                <Pressable accessibilityRole="button" disabled={disabled} onPress={onCampus}
                  style={({ pressed }) => [styles.detailRow, pressed && styles.pressed]}>
                  <Ionicons name="school-outline" color={colors.accent} size={19} importantForAccessibility="no" />
                  <Text style={styles.detailLabel}>{campusAction}</Text>
                  <Ionicons name="chevron-forward" color={colors.muted} size={16} importantForAccessibility="no" />
                </Pressable>
              )}
              {gcash !== 0 && (
                <Pressable accessibilityRole="button" disabled={disabled} onPress={onPockets}
                  style={({ pressed }) => [styles.detailRow, campusAction && styles.divided, pressed && styles.pressed]}>
                  <Ionicons name="wallet-outline" color={colors.accent} size={19} importantForAccessibility="no" />
                  <View style={styles.detailLabel}>
                    <Text style={styles.textButton}>Cash and GCash</Text>
                    <Text style={styles.detailMeta}>{amount(balance - gcash)} cash · {amount(gcash)} GCash</Text>
                  </View>
                  <Ionicons name="chevron-forward" color={colors.muted} size={16} importantForAccessibility="no" />
                </Pressable>
              )}
            </View>
          )}

          {recent.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>Recent activity</Text>
                <Pressable accessibilityRole="button" onPress={onRecap} disabled={disabled}
                  style={({ pressed }) => [styles.recap, pressed && styles.pressed]}>
                  <Text style={styles.textButton}>Weekly recap</Text>
                </Pressable>
              </View>
              <View style={styles.activityGroup}>
                {recent.map((entry, index) => (
                  <ActivityRow key={`${entry.kind}-${entry.id}`} entry={entry}
                    divided={index > 0} onEdit={disabled ? undefined : onEdit} />
                ))}
              </View>
            </View>
          )}
          {today?.period && !today.spentToday && (
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: today.noSpend, disabled }}
              disabled={disabled} onPress={() => onNoSpend(!today.noSpend)}
              style={({ pressed }) => [styles.noSpend, pressed && styles.pressed]}>
              <Ionicons name={today.noSpend ? 'checkmark-circle' : 'ellipse-outline'} color={colors.accent} size={19}
                importantForAccessibility="no" />
              <Text style={styles.textButton}>{today.noSpend ? 'No spend checked in' : 'No spend today'}</Text>
            </Pressable>
          )}
        </Animated.ScrollView>
      </View>
    </GestureDetector>
  );
}

const useStyles = themedStyles((colors) => ({
  scroll: { flex: 1 },
  page: { width: '100%', maxWidth: 540, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 21, paddingBottom: 26, gap: 20 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  brandMark: { width: 46, height: 46 },
  brandCopy: { flex: 1, gap: 2 },
  wordmark: { color: colors.text, fontSize: 29, fontWeight: '800', letterSpacing: -0.9 },
  brandDate: { color: colors.muted, fontSize: 14, lineHeight: 19 },
  wallet: { padding: 21, borderRadius: 24, backgroundColor: colors.hero, gap: 6, overflow: 'hidden' },
  walletSlide: { flexGrow: 1, justifyContent: 'space-between' },
  walletRing: { position: 'absolute', right: -25, top: -55, width: 148, height: 148, borderRadius: 74,
    borderWidth: 18, borderColor: colors.heroDecoration },
  walletHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  walletLabel: { color: colors.heroMuted, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  walletLink: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
  walletLinkLabel: { color: colors.heroAccent, fontSize: 13, fontWeight: '700', flexShrink: 1 },
  walletAmount: { color: colors.onHero, fontSize: 51, letterSpacing: -2, fontWeight: '700',
    fontVariant: ['tabular-nums'] },
  shortfall: { color: colors.heroAccent, fontSize: 14, fontWeight: '600', marginTop: 2 },
  pace: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, marginTop: 5,
    borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.heroDivider, paddingTop: 5 },
  paceLabel: { color: colors.heroMuted, flex: 1, fontSize: 14, lineHeight: 20 },
  emptyTitle: { color: colors.onHero, fontSize: 22, fontWeight: '700' },
  walletSecondary: { color: colors.heroMuted, fontSize: 15, lineHeight: 21 },
  setup: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center',
    marginTop: 10, borderRadius: 15, backgroundColor: colors.primary, paddingHorizontal: 16 },
  setupLabel: { color: colors.onPrimary, fontSize: 15, fontWeight: '700' },
  skipOnWallet: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center', paddingHorizontal: 3 },
  setupCard: { backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
    borderRadius: 17, padding: 14, gap: 6 },
  setupActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 3 },
  fareSetupButton: { minHeight: 48, justifyContent: 'center', alignItems: 'center',
    backgroundColor: colors.primary, paddingHorizontal: 14, borderRadius: 12 },
  skipButton: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  section: { gap: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 7 },
  sectionTitle: { color: colors.text, fontSize: 20, fontWeight: '700', letterSpacing: -0.3, flexShrink: 1 },
  recap: { minHeight: 44, justifyContent: 'center', paddingLeft: 6 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -8 },
  tool: { flex: 1, flexBasis: 125, flexDirection: 'row', alignItems: 'center', gap: 7,
    minHeight: 46, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14,
    backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  logButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 54,
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, backgroundColor: colors.primary },
  mainActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: 8 },
  logSlot: { flexGrow: 2, flexBasis: 136 },
  baonSlot: { flexGrow: 1, flexBasis: 100 },
  baonButton: { minHeight: 54, flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, padding: 10, backgroundColor: colors.tint, borderRadius: 16 },
  logLabel: { color: colors.onPrimary, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  textButton: { color: colors.accent, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  noSpend: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46 },
  todayDetails: { backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, borderRadius: 16 },
  detailRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 12, paddingVertical: 8, gap: 9 },
  detailLabel: { color: colors.accent, flex: 1, fontSize: 14, fontWeight: '600' },
  detailMeta: { color: colors.muted, fontSize: 13, marginTop: 2 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  activityGroup: { backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line, borderRadius: 17 },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.6 },
}));
