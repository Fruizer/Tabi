import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { Expense, ExpenseKind, Today } from './ledger';
import { activityLabels, amount, colors } from './presentation';
import { ActivityRow, line, PageHeading } from './TabiUI';

const { white, ink, muted, lime, green } = colors;
const logTypes = ['lunch', 'pamasahe'] as const;

type Props = {
  date: string;
  today: Today | null;
  balance: number | null;
  reserved: number;
  loading: boolean;
  saving: boolean;
  onLog: (kind: ExpenseKind, preset: number | null) => void;
  onOtherAmount: () => void;
  onEdit: (expense: Expense) => void;
  onSetup: () => void;
  onRetry: () => void;
};

export function TodayView({
  date, today, balance, reserved, loading, saving, onLog, onOtherAmount, onEdit, onSetup, onRetry,
}: Props) {
  const recent = today?.recent.slice(0, 3) ?? [];
  const disabled = loading || saving;
  const hasPresets = logTypes.some((kind) => today?.quickAdd[kind] != null);
  const freeToSpend = balance === null ? null : balance - reserved;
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
            {reserved > 0 && (
              <Text style={styles.walletBreakdown}>
                {amount(balance ?? 0)} balance − {amount(reserved)} set aside for fare
              </Text>
            )}
            {freeToSpend < 0 && (
              <Text style={styles.shortfall}>
                {amount(-freeToSpend)} {reserved > 0 ? 'short for your fare reserve' : 'over your allowance'}
              </Text>
            )}
          </>
        )}
      </View>

      {balance !== null && (
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Log an expense</Text>
          <View style={styles.logActions}>
            {logTypes.map((kind) => {
              const preset = today?.quickAdd[kind] ?? null;
              const label = kind === 'lunch' ? 'Log lunch' : 'Log pamasahe';
              return (
                <Pressable
                  key={kind}
                  accessibilityRole="button"
                  accessibilityLabel={preset === null ? label : `${label}, ${amount(preset)}`}
                  accessibilityState={{ disabled }}
                  disabled={disabled}
                  onPress={() => onLog(kind, preset)}
                  style={({ pressed }) => [styles.logButton, !pressed && styles.logResting,
                    disabled && styles.disabled]}
                >
                  <Ionicons name={kind === 'lunch' ? 'restaurant-outline' : 'bus-outline'}
                    color={green} size={20} importantForAccessibility="no" />
                  <View style={styles.logCopy}>
                    <Text style={styles.logLabel}>{label}</Text>
                    {preset !== null && <Text style={styles.logAmount}>{amount(preset)}</Text>}
                  </View>
                </Pressable>
              );
            })}
          </View>
          {hasPresets && (
            <Pressable accessibilityRole="button" disabled={disabled} onPress={onOtherAmount}
              style={({ pressed }) => [styles.otherAmount, pressed && styles.pressed]}>
              <Text style={styles.textButton}>Log a different amount</Text>
            </Pressable>
          )}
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
  logActions: { flexDirection: 'row', gap: 10 },
  logButton: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 57,
    paddingHorizontal: 12, paddingVertical: 11, borderRadius: 16, backgroundColor: '#DDE8DB' },
  logResting: { backgroundColor: '#E7EEE3' },
  logCopy: { flex: 1, gap: 2 },
  logLabel: { color: ink, fontSize: 15, fontWeight: '700' },
  logAmount: { color: muted, fontSize: 13, fontVariant: ['tabular-nums'] },
  otherAmount: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', marginTop: -4 },
  textButton: { color: green, fontSize: 14, fontWeight: '600' },
  activityGroup: { backgroundColor: white, borderWidth: StyleSheet.hairlineWidth,
    borderColor: line, borderRadius: 17 },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.6 },
});
