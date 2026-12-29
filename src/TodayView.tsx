import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { Expense, Today } from './ledger';
import { amount, colors } from './presentation';
import { ActivityRow, line, PageHeading } from './TabiUI';
import { dateFromKey, daysBetween } from './planning';

const { white, ink, muted, lime, green } = colors;
type Props = {
  date: string;
  today: Today | null;
  balance: number | null;
  reserved: number;
  otherReserved: number;
  loading: boolean;
  saving: boolean;
  onLog: () => void;
  onPreview: () => void;
  onBalanceCheck: () => void;
  onEdit: (expense: Expense) => void;
  onSetup: () => void;
  onRetry: () => void;
  onNoSpend: (checked: boolean) => void;
};

export function TodayView({
  date, today, balance, reserved, otherReserved, loading, saving, onLog, onPreview,
  onBalanceCheck, onEdit, onSetup, onRetry, onNoSpend,
}: Props) {
  const recent = today?.recent.slice(0, 3) ?? [];
  const disabled = loading || saving;
  const freeToSpend = balance === null ? null : balance - reserved - otherReserved;
  const nextBaon = today?.period?.nextBaonOn;
  const days = nextBaon && today ? daysBetween(today.dateKey, nextBaon) : null;
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <PageHeading title="Today" subtitle={date} />
      <View style={styles.wallet}>
        {freeToSpend === null ? (
          <>
            <Text style={styles.emptyTitle}>{today ? 'Set your allowance' : 'Your allowance'}</Text>
            <Text style={styles.walletSecondary}>
              {today ? 'Enter how much baon you have to start.'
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
          </>
        ) : (
          <>
            <Text style={styles.walletLabel}>Free to spend</Text>
            <Text accessibilityLiveRegion="polite" adjustsFontSizeToFit numberOfLines={1} style={styles.walletAmount}>
              {amount(Math.max(0, freeToSpend))}
            </Text>
            {(reserved > 0 || otherReserved > 0) && (
              <Text style={styles.walletBreakdown}>
                {amount(balance ?? 0)} balance
                {reserved > 0 ? ` − ${amount(reserved)} fare` : ''}
                {otherReserved > 0 ? ` − ${amount(otherReserved)} set aside` : ''}
              </Text>
            )}
            {freeToSpend < 0 && (
              <Text style={styles.shortfall}>
                {amount(-freeToSpend)} {reserved + otherReserved > 0 ? 'short after set-asides' : 'over your allowance'}
              </Text>
            )}
            {nextBaon && days !== null && (
              <Text style={styles.walletBreakdown}>
                {days > 0
                  ? `${amount(Math.floor(Math.max(0, freeToSpend) / days))} a day until ${dateFromKey(nextBaon).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}`
                  : days === 0 ? 'Next baon is due today' : 'Your next baon date has passed'}
              </Text>
            )}
          </>
        )}
      </View>

      {balance !== null && (
        <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
          onPress={onLog} style={({ pressed }) => [styles.logButton, pressed && styles.pressed,
            disabled && styles.disabled]}>
          <Ionicons name="add-outline" color={ink} size={22} importantForAccessibility="no" />
          <Text style={styles.logLabel}>Log an expense</Text>
        </Pressable>
      )}

      {balance !== null && (
        <View style={styles.tools}>
          <Pressable accessibilityRole="button" disabled={disabled} onPress={onPreview}
            style={({ pressed }) => [styles.tool, pressed && styles.pressed]}>
            <Ionicons name="calculator-outline" color={green} size={17} importantForAccessibility="no" />
            <Text style={styles.textButton}>Kaya pa ba?</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={disabled} onPress={onBalanceCheck}
            style={({ pressed }) => [styles.tool, pressed && styles.pressed]}>
            <Ionicons name="wallet-outline" color={green} size={17} importantForAccessibility="no" />
            <Text style={styles.textButton}>Balance check</Text>
          </Pressable>
        </View>
      )}

      {recent.length > 0 && (
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Recent activity</Text>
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
          <Ionicons name={today.noSpend ? 'checkmark-circle' : 'ellipse-outline'} color={green} size={19}
            importantForAccessibility="no" />
          <Text style={styles.textButton}>{today.noSpend ? 'No spend checked in' : 'No spend today'}</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  page: { width: '100%', maxWidth: 540, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 21, paddingBottom: 26, gap: 20 },
  wallet: { padding: 21, borderRadius: 24, backgroundColor: green, gap: 6 },
  walletLabel: { color: '#D6E5D9', fontSize: 14, fontWeight: '600' },
  walletAmount: { color: white, fontSize: 51, letterSpacing: -2, fontWeight: '700',
    fontVariant: ['tabular-nums'] },
  walletBreakdown: { color: '#E0EBDD', fontSize: 14, lineHeight: 20, marginTop: 4 },
  shortfall: { color: lime, fontSize: 14, fontWeight: '600', marginTop: 2 },
  emptyTitle: { color: white, fontSize: 22, fontWeight: '700' },
  walletSecondary: { color: '#E0EBDD', fontSize: 15, lineHeight: 21 },
  setup: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center',
    marginTop: 10, borderRadius: 15, backgroundColor: lime, paddingHorizontal: 16 },
  setupLabel: { color: ink, fontSize: 15, fontWeight: '700' },
  section: { gap: 10 },
  sectionTitle: { color: ink, fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -8 },
  tool: { flex: 1, flexBasis: 125, flexDirection: 'row', alignItems: 'center', gap: 7,
    minHeight: 46, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14,
    backgroundColor: white, borderWidth: StyleSheet.hairlineWidth, borderColor: line },
  logButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 54,
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, backgroundColor: lime },
  logLabel: { color: ink, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  textButton: { color: green, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  noSpend: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46 },
  activityGroup: { backgroundColor: white, borderWidth: StyleSheet.hairlineWidth,
    borderColor: line, borderRadius: 17 },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.6 },
});
