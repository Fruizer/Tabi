import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo, AppState, BackHandler, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  addBaon, allowanceBalance, logExpense, readToday, setAllowance, setFareSchedule, setQuickAdd,
  startNewAllowance, undoExpense,
  type Expense, type ExpenseKind, type Today,
} from './src/ledger';
import { AllowanceHistory } from './src/AllowanceHistory';
import { ExpenseEditor } from './src/ExpenseEditor';
import { PlanView } from './src/PlanView';
import { TabBar, type Tab } from './src/TabiUI';
import { TodayView } from './src/TodayView';
import { fareReserve, localDateKey, schoolDays } from './src/schoolWeek';
import { activityLabels, amount, colors, parseAmount } from './src/presentation';

const { paper, ink, muted, green, lime, white } = colors;

const dayFormat = new Intl.DateTimeFormat('en-PH', {
  weekday: 'long', month: 'long', day: 'numeric',
});
type Form = ExpenseKind | 'allowance' | 'schedule' | 'quickAdd' | 'newAllowance' | 'topUp' | 'otherExpense';

const expenseKinds = ['lunch', 'pamasahe'] as const;

type QuickNotice = { message: string; expense?: Expense };

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Tabi />
    </SafeAreaProvider>
  );
}

function Tabi() {
  const [today, setToday] = useState<Today | null>(null);
  const [date, setDate] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<Form | null>(null);
  const [draft, setDraft] = useState('');
  const [carryBalance, setCarryBalance] = useState(false);
  const [tab, setTab] = useState<Tab>('today');
  const [historyPeriod, setHistoryPeriod] = useState<number | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [quickDraft, setQuickDraft] = useState({ lunch: '', pamasahe: '' });
  const [quickNotice, setQuickNotice] = useState<QuickNotice | null>(null);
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

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tab === 'history' && historyPeriod !== null) {
        setHistoryPeriod(null);
        return true;
      }
      if (tab !== 'today') {
        setTab('today');
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [tab, historyPeriod]);

  useEffect(() => {
    if (!quickNotice || saving) return;

    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = Platform.OS === 'android'
      ? AccessibilityInfo.getRecommendedTimeoutMillis(10000).catch(() => 10000)
      : Promise.resolve(10000);
    void timeout.then((duration) => {
      if (active) timer = setTimeout(() => setQuickNotice(null), duration);
    });
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [quickNotice, saving]);

  const period = today?.period ?? null;
  const startingAllowance = period ? period.startingCents + period.carriedCents : null;
  const balance = period ? allowanceBalance(period) : null;
  const canCarry = Math.max(0, balance ?? 0);
  const fareSchedule = today?.fareSchedule ?? null;
  const farePaidToday = today?.dateKey === dateKey ? today.farePaidToday : 0;
  const { reserved, reservedToday } = fareReserve(date, fareSchedule, farePaidToday);
  const allowanceAction = startingAllowance === null ? 'Set allowance' : 'Edit allowance';
  const formTitles = {
    allowance: allowanceAction,
    lunch: 'Log lunch',
    pamasahe: 'Log pamasahe',
    schedule: 'Set school days',
    quickAdd: 'Quick add amounts',
    newAllowance: 'Start new allowance',
    topUp: 'Add baon',
    otherExpense: 'Log a different amount',
  };
  const amountLabel = form === 'schedule' ? 'Fare per onsite day'
    : form === 'newAllowance' ? 'New baon in pesos' : 'Amount in pesos';
  const quickAdd = today?.quickAdd ?? { lunch: null, pamasahe: null };
  const canLog = startingAllowance !== null && !loading && !saving;
  const undoable = quickNotice?.expense;

  function showAmountForm(nextForm: Form) {
    setFormError('');
    if (nextForm === 'schedule') {
      setOnsiteDays(fareSchedule?.onsiteDays ?? []);
      setDraft(fareSchedule ? String(fareSchedule.fareCents / 100) : '');
    } else if (nextForm === 'quickAdd') {
      setQuickDraft({
        lunch: quickAdd.lunch === null ? '' : String(quickAdd.lunch / 100),
        pamasahe: quickAdd.pamasahe === null ? '' : String(quickAdd.pamasahe / 100),
      });
    } else {
      setDraft(nextForm === 'allowance' && period ? String(period.startingCents / 100) : '');
      if (nextForm === 'newAllowance') setCarryBalance(false);
    }
    setForm(nextForm);
  }

  function toggleOnsiteDay(index: number) {
    setOnsiteDays((days) => days.includes(index)
      ? days.filter((day) => day !== index)
      : [...days, index]);
    setFormError('');
  }

  async function write(operation: () => Promise<void>, onError: () => void) {
    if (savingNow.current) return;
    savingNow.current = true;
    setSaving(true);
    try {
      await operation();
      await refresh();
    } catch (error) {
      console.warn('Tabi could not update the ledger.', error);
      onError();
    } finally {
      savingNow.current = false;
      setSaving(false);
    }
  }

  async function recordExpense(kind: ExpenseKind, cents: number) {
    const now = new Date();
    const expense = await logExpense(kind, cents, now);
    setDate(now);
    return expense;
  }

  function saveForm(operation: () => Promise<unknown>, errorMessage = 'Couldn’t save that amount. Try again.') {
    return write(async () => {
      setFormError('');
      await operation();
      setForm(null);
    }, () => setFormError(errorMessage));
  }

  async function save() {
    if (savingNow.current || form === null || form === 'otherExpense') return;
    if (form === 'quickAdd') {
      const lunch = parseAmount(quickDraft.lunch);
      const pamasahe = parseAmount(quickDraft.pamasahe);
      if (
        (quickDraft.lunch.trim() !== '' && (lunch === null || lunch === 0))
        || (quickDraft.pamasahe.trim() !== '' && (pamasahe === null || pamasahe === 0))
      ) {
        setFormError('Enter an amount above ₱0 with up to two decimal places, or leave it blank.');
        return;
      }
      await saveForm(() => setQuickAdd({ lunch, pamasahe }));
      return;
    }

    const needsPositive = form === 'lunch' || form === 'pamasahe' || form === 'topUp';
    const cents = form === 'schedule' && onsiteDays.length === 0 && draft.trim() === ''
      ? 0 : parseAmount(draft);
    if (cents === null || (needsPositive && cents === 0)) {
      setFormError(needsPositive
        ? 'Enter an amount above ₱0 with up to two decimal places.'
        : 'Enter a peso amount with up to two decimal places.');
      return;
    }

    if (form === 'allowance') {
      await saveForm(() => setAllowance(cents));
    } else if (form === 'newAllowance') {
      await saveForm(async () => {
        await startNewAllowance(cents, carryBalance);
        setQuickNotice({ message: 'New allowance started' });
      }, 'Couldn’t start a new allowance. Try again.');
    } else if (form === 'topUp') {
      await saveForm(() => addBaon(cents));
    } else if (form === 'schedule') {
      await saveForm(() => setFareSchedule({ fareCents: cents, onsiteDays }));
    } else {
      await saveForm(() => recordExpense(form, cents));
    }
  }

  function quickLog(kind: ExpenseKind, cents: number) {
    if (!canLog) return;
    return write(async () => {
      const expense = await recordExpense(kind, cents);
      setQuickNotice({ message: `${activityLabels[kind]} logged · ${amount(cents)}`, expense });
    }, () => setQuickNotice((notice) => ({
      message: 'Couldn’t log that expense. Try again.',
      expense: notice?.expense,
    })));
  }

  function undoQuickAdd(expense: Expense) {
    return write(async () => {
      const removed = await undoExpense(expense);
      setQuickNotice({ message: removed ? `${activityLabels[expense.kind]} entry undone` : 'Entry already removed' });
    }, () => setQuickNotice({ message: 'Couldn’t undo that entry. Try again.', expense }));
  }

  function dismiss() {
    if (!savingNow.current) setForm(null);
  }

  function expenseChanged(expense: Expense) {
    setEditingExpense(null);
    setQuickNotice((notice) => notice?.expense?.id === expense.id && notice.expense.kind === expense.kind
      ? null : notice);
    setHistoryRevision((revision) => revision + 1);
    void refresh();
  }

  function selectTab(next: Tab) {
    if (next === 'history' && tab === 'history') setHistoryPeriod(null);
    setTab(next);
  }

  return (
    <SafeAreaView style={styles.screen}>
      {tab === 'today' && (
        <TodayView
          date={dayFormat.format(date)}
          today={today}
          balance={balance}
          reserved={reserved}
          loading={loading}
          saving={saving}
          onLog={(kind, preset) => preset === null ? showAmountForm(kind) : void quickLog(kind, preset)}
          onOtherAmount={() => showAmountForm('otherExpense')}
          onEdit={setEditingExpense}
          onSetup={() => showAmountForm('allowance')}
          onRetry={() => void refresh()}
        />
      )}
      {tab === 'plan' && (
        <PlanView
          today={today}
          balance={balance}
          reservedToday={reservedToday}
          disabled={today === null || loading || saving}
          onAction={showAmountForm}
        />
      )}
      {tab === 'history' && (
        <AllowanceHistory
          periodId={historyPeriod}
          onSelectPeriod={setHistoryPeriod}
          onEditExpense={setEditingExpense}
          revision={historyRevision}
        />
      )}

      {quickNotice && (
        <View style={styles.noticeContainer}>
          <View style={styles.notice}>
            <Text accessibilityLiveRegion="polite" style={styles.noticeMessage}>{quickNotice.message}</Text>
            {undoable && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Undo ${undoable.kind} of ${amount(undoable.cents)}`}
                disabled={saving}
                onPress={() => void undoQuickAdd(undoable)}
                style={({ pressed }) => [styles.noticeButton, pressed && styles.pressed]}
              >
                <Text style={styles.noticeAction}>Undo</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss message"
              onPress={() => setQuickNotice(null)}
              style={({ pressed }) => [styles.noticeButton, pressed && styles.pressed]}
            >
              <Text style={styles.noticeClose}>×</Text>
            </Pressable>
          </View>
        </View>
      )}

      <TabBar selected={tab} onSelect={selectTab} />

      <Modal
        animationType="fade"
        onRequestClose={dismiss}
        onShow={() => {
          if (form !== 'schedule' && form !== 'quickAdd' && form !== 'otherExpense') amountInput.current?.focus();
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
              {form === 'otherExpense' ? (
                <View style={styles.expenseChoices}>
                  {expenseKinds.map((kind) => (
                    <Pressable key={kind} accessibilityRole="button" onPress={() => showAmountForm(kind)}
                      style={({ pressed }) => [styles.expenseChoice, pressed && styles.pressed]}>
                      <Text style={styles.choiceLabel}>{formTitles[kind]}</Text>
                    </Pressable>
                  ))}
                  <Pressable accessibilityRole="button" onPress={dismiss} style={styles.secondaryButton}>
                    <Text style={styles.primaryLabel}>Cancel</Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  {form === 'allowance' && startingAllowance !== null && (
                    <Text style={styles.secondary}>Adjust the baon you started with. Your spending, carryover, and extra baon stay in this period.</Text>
                  )}
                  {form === 'newAllowance' && (
                    <Text style={styles.secondary}>Your current period will close and stay in History.</Text>
                  )}
                  {form === 'topUp' && (
                    <Text style={styles.secondary}>Add extra money to your current allowance.</Text>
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
                  {form === 'quickAdd' ? (
                    <>
                      <Text style={styles.secondary}>Set the amount you usually pay. Leave a field blank to turn off that shortcut.</Text>
                      {expenseKinds.map((kind) => (
                        <View key={kind} style={styles.quickField}>
                          <Text style={styles.inputLabel}>{activityLabels[kind]} in pesos</Text>
                          <TextInput
                            accessibilityLabel={`Usual ${kind} amount in pesos`}
                            editable={!saving}
                            keyboardType="decimal-pad"
                            maxLength={10}
                            onChangeText={(value) => {
                              setQuickDraft((drafts) => ({ ...drafts, [kind]: value }));
                              setFormError('');
                            }}
                            placeholder="0.00"
                            placeholderTextColor={muted}
                            selectTextOnFocus
                            style={styles.input}
                            value={quickDraft[kind]}
                          />
                        </View>
                      ))}
                    </>
                  ) : (
                    <>
                      <Text style={styles.inputLabel}>{amountLabel}</Text>
                      <TextInput
                        ref={amountInput}
                        autoFocus={form === 'lunch' || form === 'pamasahe'}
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
                    </>
                  )}
                  {form === 'newAllowance' && canCarry > 0 && (
                    <View style={styles.carryRow}>
                      <Text style={styles.carryLabel}>Carry over {amount(canCarry)}</Text>
                      <Switch
                        accessibilityLabel={`Carry over ${amount(canCarry)}`}
                        disabled={saving}
                        onValueChange={setCarryBalance}
                        value={carryBalance}
                      />
                    </View>
                  )}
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
                      <Text style={styles.primaryLabel}>
                        {saving ? 'Saving…' : form === 'newAllowance' ? 'Start allowance' : 'Save'}
                      </Text>
                    </Pressable>
                  </View>
                </>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
      {editingExpense && (
        <ExpenseEditor
          expense={editingExpense}
          onClose={() => setEditingExpense(null)}
          onChanged={() => expenseChanged(editingExpense)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  secondary: { color: muted, fontSize: 15 },
  primary: { minHeight: 56, backgroundColor: lime, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  primaryLabel: { color: ink, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  quickField: { gap: 6 },
  pressed: { opacity: 0.8 },
  sectionTitle: { color: ink, fontSize: 21, fontWeight: '700' },
  noticeContainer: { alignItems: 'center', paddingHorizontal: 14, paddingBottom: 8 },
  notice: { width: '100%', maxWidth: 496, backgroundColor: green, borderRadius: 16,
    flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 2 },
  noticeMessage: { color: white, fontSize: 14, fontWeight: '600', paddingVertical: 8, flex: 1 },
  noticeButton: { minWidth: 44, minHeight: 48, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
  noticeAction: { color: lime, fontSize: 15, fontWeight: '700' },
  noticeClose: { color: white, fontSize: 22 },
  modalBackdrop: { flex: 1, backgroundColor: '#14241BBB' },
  modalLayout: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 22 },
  dialog: { width: '100%', maxWidth: 400, backgroundColor: white, borderRadius: 24, padding: 22, gap: 8 },
  expenseChoices: { gap: 8, marginTop: 8 },
  expenseChoice: { minHeight: 48, justifyContent: 'center', borderRadius: 12,
    paddingHorizontal: 14, backgroundColor: '#E7EEE3' },
  choiceLabel: { color: ink, fontSize: 16, fontWeight: '600' },
  carryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    minHeight: 48, gap: 12, paddingVertical: 4 },
  carryLabel: { color: ink, fontSize: 15, fontWeight: '600', flexShrink: 1 },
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
