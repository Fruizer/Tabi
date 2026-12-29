import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  AppState, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { logLunch, logPamasahe, readToday, setAllowance, setFareSchedule, type Today } from './src/ledger';
import { fareReserve, localDateKey, schoolDays } from './src/schoolWeek';

const paper = '#F7F5ED';
const ink = '#21342B';
const muted = '#546359';
const green = '#254638';
const lime = '#E7EFAD';
const white = '#FFFEF8';

const dayFormat = new Intl.DateTimeFormat('en-PH', {
  weekday: 'long', month: 'long', day: 'numeric',
});
const expenseDateFormat = new Intl.DateTimeFormat('en-PH', {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
});
const wholePesos = new Intl.NumberFormat('en-PH', {
  style: 'currency', currency: 'PHP', maximumFractionDigits: 0,
});
const pesosAndCentavos = new Intl.NumberFormat('en-PH', {
  style: 'currency', currency: 'PHP',
});

function amount(cents: number) {
  return (cents % 100 === 0 ? wholePesos : pesosAndCentavos).format(cents / 100);
}

function parseAmount(draft: string) {
  const normalized = draft.trim().replace(',', '.');
  if (!/^(?:[0-9]{1,7}(?:\.[0-9]{0,2})?|\.[0-9]{1,2})$/.test(normalized)) {
    return null;
  }
  const [pesos, centavos = ''] = normalized.split('.');
  return Number(pesos) * 100 + Number(centavos.padEnd(2, '0'));
}

type Form = 'allowance' | 'lunch' | 'pamasahe' | 'schedule';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <TodayScreen />
    </SafeAreaProvider>
  );
}

function TodayScreen() {
  const [today, setToday] = useState<Today | null>(null);
  const [date, setDate] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<Form | null>(null);
  const [draft, setDraft] = useState('');
  const [onsiteDays, setOnsiteDays] = useState<number[]>([]);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingNow = useRef(false);
  const latestRead = useRef(0);
  const amountInput = useRef<ComponentRef<typeof TextInput>>(null);

  const dateKey = localDateKey(date);
  const refresh = useCallback(async () => {
    const read = ++latestRead.current;
    setLoading(true);
    try {
      const result = await readToday(localDateKey(new Date()));
      if (read === latestRead.current) setToday(result);
    } catch (error) {
      console.warn('Tabi could not open the ledger.', error);
      if (read === latestRead.current) setToday(null);
    } finally {
      if (read === latestRead.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [dateKey, refresh]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setDate(new Date());
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    const timer = setTimeout(() => setDate(new Date()), Math.max(0, midnight.getTime() - Date.now()));
    return () => clearTimeout(timer);
  }, [date]);

  const startingAllowance = today?.allowance ?? null;
  const balance = startingAllowance === null ? null : startingAllowance - (today?.spent ?? 0);
  const fareSchedule = today?.fareSchedule ?? null;
  const farePaidToday = today?.dateKey === dateKey ? today.farePaidToday : 0;
  const { reserved, reservedToday } = fareReserve(date, fareSchedule, farePaidToday);
  const freeToSpend = balance === null ? null : balance - reserved;
  const schoolDayList = schoolDays.filter((_, index) => fareSchedule?.onsiteDays.includes(index))
    .map((day) => day.slice(0, 3)).join(', ');
  const allowanceAction = startingAllowance === null ? 'Set allowance' : 'Edit allowance';
  const formTitles = {
    allowance: allowanceAction,
    lunch: 'Log lunch',
    pamasahe: 'Log pamasahe',
    schedule: 'Set school days',
  };
  const amountLabel = form === 'schedule' ? 'Fare per onsite day' : 'Amount in pesos';
  const canLog = startingAllowance !== null && !loading && !saving;

  function showAmountForm(nextForm: Form) {
    setFormError('');
    if (nextForm === 'schedule') {
      setOnsiteDays(fareSchedule?.onsiteDays ?? []);
      setDraft(fareSchedule ? String(fareSchedule.fareCents / 100) : '');
    } else {
      setDraft(nextForm === 'allowance' && startingAllowance !== null ? String(startingAllowance / 100) : '');
    }
    setForm(nextForm);
  }

  function toggleOnsiteDay(index: number) {
    setOnsiteDays((days) => days.includes(index)
      ? days.filter((day) => day !== index)
      : [...days, index]);
    setFormError('');
  }

  async function save() {
    if (savingNow.current || form === null) return;
    const isExpense = form === 'lunch' || form === 'pamasahe';
    const cents = form === 'schedule' && onsiteDays.length === 0 && draft.trim() === ''
      ? 0 : parseAmount(draft);
    if (cents === null || (isExpense && cents === 0)) {
      setFormError(isExpense
        ? 'Enter an amount above ₱0 with up to two decimal places.'
        : 'Enter a peso amount with up to two decimal places.');
      return;
    }

    savingNow.current = true;
    setSaving(true);
    setFormError('');
    try {
      if (form === 'allowance') {
        await setAllowance(cents);
      } else if (form === 'schedule') {
        await setFareSchedule({ fareCents: cents, onsiteDays });
      } else if (form === 'pamasahe') {
        const now = new Date();
        await logPamasahe(cents, localDateKey(now), now.getTime());
        setDate(now);
      } else {
        await logLunch(cents);
      }
      setForm(null);
      await refresh();
    } catch (error) {
      console.warn('Tabi could not save the amount.', error);
      setFormError('Couldn’t save that amount. Try again.');
    } finally {
      savingNow.current = false;
      setSaving(false);
    }
  }

  function dismiss() {
    if (!savingNow.current) setForm(null);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.page}>
          <View style={styles.brand}>
            <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.brandMark}>
              <Text style={styles.brandLetter}>T</Text>
            </View>
            <Text style={styles.brandName}>Tabi</Text>
          </View>

          <View style={styles.todayHeading}>
            <Text accessibilityRole="header" style={styles.title}>Today</Text>
            <Text style={styles.secondary}>{dayFormat.format(date)}</Text>
          </View>

          <View style={styles.balanceCard}>
            <View style={styles.balanceTop}>
              <Text style={styles.balanceLabel}>Free to spend</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: loading }}
                disabled={loading}
                onPress={() => today === null ? void refresh() : showAmountForm('allowance')}
                style={({ pressed }) => [styles.allowanceButton, pressed && styles.pressed]}
              >
                <Text style={styles.allowanceButtonLabel}>
                  {today === null && !loading ? 'Try again' : allowanceAction}
                </Text>
              </Pressable>
            </View>
            <Text accessibilityLiveRegion="polite" adjustsFontSizeToFit numberOfLines={1} style={styles.balance}>
              {freeToSpend === null ? '—' : amount(freeToSpend)}
            </Text>
            {freeToSpend !== null && freeToSpend < 0 && (
              <Text style={styles.shortfall}>
                {reserved > 0
                  ? `${amount(-freeToSpend)} short after setting aside fare`
                  : `${amount(-freeToSpend)} over your allowance`}
              </Text>
            )}
            <View style={styles.metrics}>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>Allowance left</Text>
                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.metricValue}>
                  {balance === null ? '—' : amount(balance)}
                </Text>
              </View>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>Fare reserved</Text>
                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.metricValue}>
                  {today ? amount(reserved) : '—'}
                </Text>
              </View>
            </View>
            <View style={styles.secondaryMetrics}>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>Starting allowance</Text>
                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.metricValue}>
                  {startingAllowance === null ? '—' : amount(startingAllowance)}
                </Text>
              </View>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>Total spent</Text>
                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.metricValue}>
                  {today ? amount(today.spent) : '—'}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.quickActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canLog }}
              disabled={!canLog}
              onPress={() => showAmountForm('lunch')}
              style={({ pressed }) => [
                styles.primary, styles.quickAction, styles.lunchButton,
                !canLog && styles.disabled, pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryLabel}>Log lunch</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canLog }}
              disabled={!canLog}
              onPress={() => showAmountForm('pamasahe')}
              style={({ pressed }) => [
                styles.primary, styles.quickAction, !canLog && styles.disabled, pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryLabel}>Log pamasahe</Text>
            </Pressable>
          </View>

          {today !== null && (
            <View style={styles.reserveCard}>
              <View style={styles.reserveTop}>
                <View style={styles.reserveDetails}>
                  <Text accessibilityRole="header" style={styles.reserveTitle}>Pamasahe reserve</Text>
                  {schoolDayList !== '' && <Text style={styles.secondary}>{schoolDayList} each week</Text>}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={fareSchedule ? 'Edit school days' : 'Set school days'}
                  disabled={loading || saving}
                  onPress={() => showAmountForm('schedule')}
                  style={({ pressed }) => [styles.planButton, pressed && styles.pressed]}
                >
                  <Text style={styles.planButtonLabel}>{fareSchedule ? 'Edit schedule' : 'Set school days'}</Text>
                </Pressable>
              </View>
              <Text style={styles.reserveNote}>
                {fareSchedule && schoolDayList !== ''
                  ? `${amount(fareSchedule.fareCents)} per onsite day · ${amount(reservedToday)} reserved today`
                  : 'Choose the school days you want to reserve fare for every week.'}
              </Text>
            </View>
          )}

          {today !== null && (
            <View style={styles.activity}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Recent spending</Text>
              <View style={styles.entries}>
                {today.recent.length === 0 ? (
                  <Text style={styles.empty}>
                    {startingAllowance === null
                      ? 'Set your allowance to start logging expenses.'
                      : 'Your lunch and pamasahe entries will show up here.'}
                  </Text>
                ) : today.recent.map((expense, index) => (
                  <View key={`${expense.kind}-${expense.id}`} style={[styles.entry, index > 0 && styles.entryDivider]}>
                    <View style={styles.entryDetails}>
                      <Text style={styles.entryName}>{expense.kind === 'lunch' ? 'Lunch' : 'Pamasahe'}</Text>
                      <Text style={styles.entryTime}>{expenseDateFormat.format(expense.loggedAt)}</Text>
                    </View>
                    <Text style={styles.entryAmount}>{amount(-expense.cents)}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
          <Text accessibilityLiveRegion="polite" style={styles.status}>
            {saving ? 'Saving…' : loading ? 'Opening your allowance…'
              : today === null ? 'Couldn’t open your allowance.' : 'Saved on this device'}
          </Text>
        </View>
      </ScrollView>

      <Modal
        animationType="fade"
        onRequestClose={dismiss}
        onShow={() => {
          if (form !== 'schedule') amountInput.current?.focus();
        }}
        transparent
        visible={form !== null}
      >
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBackdrop}>
          <ScrollView
            bounces={false}
            contentContainerStyle={styles.modalLayout}
            keyboardShouldPersistTaps="handled"
          >
            <View accessibilityViewIsModal style={styles.dialog}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>{form && formTitles[form]}</Text>
              {form === 'allowance' && startingAllowance !== null && (
                <Text style={styles.secondary}>Your logged lunches will stay.</Text>
              )}
              {form === 'pamasahe' && (
                <Text style={styles.secondary}>
                  {reservedToday > 0
                    ? `You have ${amount(reservedToday)} set aside for rides today.`
                    : 'This fare comes out of what’s free to spend.'}
                </Text>
              )}
              {form === 'schedule' && (
                <View style={styles.weekEditor}>
                  <Text style={styles.secondary}>Your school days and fare repeat every week.</Text>
                  <Text style={styles.inputLabel}>Onsite days</Text>
                  <View style={styles.dayGrid}>
                    {schoolDays.map((day, index) => {
                      const selected = onsiteDays.includes(index);
                      return (
                        <Pressable
                          key={day}
                          accessibilityRole="checkbox"
                          accessibilityLabel={day}
                          accessibilityState={{ checked: selected, disabled: saving }}
                          disabled={saving}
                          onPress={() => toggleOnsiteDay(index)}
                          style={({ pressed }) => [
                            styles.day, selected && styles.selectedDay, pressed && styles.pressed,
                          ]}
                        >
                          <Text style={[styles.dayLabel, selected && styles.selectedDayLabel]}>
                            {day.slice(0, 3)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}
              <Text style={styles.inputLabel}>{amountLabel}</Text>
              <TextInput
                ref={amountInput}
                accessibilityLabel={form === 'schedule' ? 'Fare per onsite day in pesos' : amountLabel}
                editable={!saving}
                keyboardType="decimal-pad"
                maxLength={10}
                onChangeText={(value) => {
                  setDraft(value);
                  setFormError('');
                }}
                onSubmitEditing={() => void save()}
                placeholder="0.00"
                placeholderTextColor={muted}
                returnKeyType="done"
                selectTextOnFocus
                style={styles.input}
                value={draft}
              />
              {form === 'schedule' && <Text style={styles.secondary}>Include the ride home in your daily fare.</Text>}
              {formError !== '' && (
                <Text accessibilityLiveRegion="polite" style={styles.error}>{formError}</Text>
              )}
              <View style={styles.dialogActions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={dismiss}
                  style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
                >
                  <Text style={styles.primaryLabel}>Cancel</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={() => void save()}
                  style={({ pressed }) => [styles.primary, styles.saveButton, pressed && styles.pressed]}
                >
                  <Text style={styles.primaryLabel}>{saving ? 'Saving…' : 'Save'}</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  scrollContent: { alignItems: 'center' },
  page: { width: '100%', maxWidth: 540, paddingHorizontal: 22, paddingTop: 18, paddingBottom: 28 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandMark: { width: 34, height: 34, borderRadius: 10, backgroundColor: green,
    alignItems: 'center', justifyContent: 'center' },
  brandLetter: { color: lime, fontSize: 19, fontWeight: '800' },
  brandName: { color: ink, fontSize: 23, fontWeight: '700' },
  todayHeading: { marginTop: 26, gap: 2 },
  title: { color: ink, fontSize: 40, letterSpacing: -1.5, fontWeight: '700' },
  secondary: { color: muted, fontSize: 15 },
  balanceCard: { backgroundColor: green, borderRadius: 25, padding: 20, paddingTop: 14, marginTop: 22 },
  balanceTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  balanceLabel: { color: '#D3E3D7', fontSize: 15, fontWeight: '600', flexShrink: 1 },
  allowanceButton: { minHeight: 48, justifyContent: 'center', borderRadius: 20, paddingHorizontal: 13,
    backgroundColor: '#3B5C4D', flexShrink: 1 },
  allowanceButtonLabel: { color: white, fontSize: 14, fontWeight: '600' },
  balance: { marginTop: 4, color: white, fontSize: 54, fontWeight: '700', letterSpacing: -2,
    fontVariant: ['tabular-nums'] },
  shortfall: { color: lime, marginTop: 4, fontSize: 14, fontWeight: '600' },
  metrics: { flexDirection: 'row', gap: 16, borderTopWidth: 1, borderTopColor: '#557064',
    paddingTop: 16, marginTop: 17 },
  secondaryMetrics: { flexDirection: 'row', gap: 16, marginTop: 12 },
  metric: { flex: 1, gap: 3 },
  metricLabel: { color: '#D3E3D7', fontSize: 13 },
  metricValue: { color: white, fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'] },
  primary: { minHeight: 56, backgroundColor: lime, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  primaryLabel: { color: ink, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  quickActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  quickAction: { flex: 1, paddingVertical: 10 },
  lunchButton: { backgroundColor: '#E8EFE1' },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.8 },
  reserveCard: { backgroundColor: white, borderRadius: 18, padding: 16, marginTop: 14, gap: 10 },
  reserveTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  reserveDetails: { flex: 1, gap: 3 },
  reserveTitle: { color: ink, fontSize: 17, fontWeight: '700' },
  reserveNote: { color: muted, fontSize: 14 },
  planButton: { minHeight: 48, justifyContent: 'center', borderRadius: 16,
    backgroundColor: '#E8EFE1', paddingHorizontal: 12, flexShrink: 1 },
  planButtonLabel: { color: ink, fontSize: 14, fontWeight: '600' },
  activity: { marginTop: 27, gap: 12 },
  sectionTitle: { color: ink, fontSize: 21, fontWeight: '700' },
  entries: { backgroundColor: white, borderRadius: 18, paddingHorizontal: 16 },
  empty: { paddingVertical: 17, color: muted, fontSize: 15 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  entryDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#D9DED2' },
  entryDetails: { flex: 1, gap: 2 },
  entryName: { color: ink, fontSize: 16, fontWeight: '600' },
  entryTime: { color: muted, fontSize: 13 },
  entryAmount: { color: ink, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  status: { textAlign: 'center', color: muted, fontSize: 13, marginTop: 18 },
  modalBackdrop: { flex: 1, backgroundColor: '#14241BBB' },
  modalLayout: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 22 },
  dialog: { width: '100%', maxWidth: 400, backgroundColor: white, borderRadius: 24, padding: 22, gap: 8 },
  weekEditor: { gap: 8 },
  dayGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  day: { flexBasis: '22%', minHeight: 50, borderRadius: 12, backgroundColor: paper,
    borderWidth: 1, borderColor: '#D9DED2', alignItems: 'center', justifyContent: 'center', padding: 4 },
  selectedDay: { backgroundColor: green, borderColor: green },
  dayLabel: { color: ink, fontSize: 14, fontWeight: '600' },
  selectedDayLabel: { color: white },
  inputLabel: { color: ink, fontSize: 14, fontWeight: '600', marginTop: 10 },
  input: { minHeight: 58, borderRadius: 13, borderWidth: 1, borderColor: '#9AAE9B',
    backgroundColor: paper, color: ink, fontSize: 25, paddingHorizontal: 14, paddingVertical: 10 },
  error: { color: '#9D3025', fontSize: 13 },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  secondaryButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  saveButton: { minWidth: 90, minHeight: 48, marginTop: 0 },
});
