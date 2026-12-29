import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  AppState, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { logLunch, readToday, setAllowance, type Today } from './src/ledger';

const paper = '#F7F5ED';
const ink = '#21342B';
const muted = '#546359';
const green = '#254638';
const lime = '#E7EFAD';
const white = '#FFFEF8';

const dayFormat = new Intl.DateTimeFormat('en-PH', {
  weekday: 'long', month: 'long', day: 'numeric',
});
const lunchFormat = new Intl.DateTimeFormat('en-PH', {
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

type Form = 'allowance' | 'lunch';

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
  const [date, setDate] = useState(() => dayFormat.format(new Date()));
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<Form | null>(null);
  const [draft, setDraft] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingNow = useRef(false);
  const amountInput = useRef<ComponentRef<typeof TextInput>>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setToday(await readToday());
    } catch (error) {
      console.warn('Tabi could not open the ledger.', error);
      setToday(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setDate(dayFormat.format(new Date()));
      }
    });
    return () => subscription.remove();
  }, [refresh]);

  const startingAllowance = today?.allowance ?? null;
  const balance = startingAllowance === null ? null : startingAllowance - (today?.spent ?? 0);
  const allowanceAction = startingAllowance === null ? 'Set allowance' : 'Edit allowance';
  const formTitle = form === 'allowance' ? allowanceAction : 'Log lunch';
  const canLogLunch = startingAllowance !== null && !loading;

  function showAmountForm(nextForm: Form) {
    setFormError('');
    setDraft(nextForm === 'allowance' && startingAllowance !== null ? String(startingAllowance / 100) : '');
    setForm(nextForm);
  }

  async function save() {
    if (savingNow.current || form === null) return;
    const cents = parseAmount(draft);
    if (cents === null || (form === 'lunch' && cents === 0)) {
      setFormError(form === 'lunch'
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
            <Text style={styles.secondary}>{date}</Text>
          </View>

          <View style={styles.balanceCard}>
            <View style={styles.balanceTop}>
              <Text style={styles.balanceLabel}>Allowance left</Text>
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
              {balance === null ? '—' : amount(balance)}
            </Text>
            {balance !== null && balance < 0 && (
              <Text style={styles.shortfall}>{amount(-balance)} over your allowance</Text>
            )}
            <View style={styles.metrics}>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>Starting allowance</Text>
                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.metricValue}>
                  {startingAllowance === null ? '—' : amount(startingAllowance)}
                </Text>
              </View>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>Spent on lunch</Text>
                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.metricValue}>
                  {today ? amount(today.spent) : '—'}
                </Text>
              </View>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canLogLunch }}
            disabled={!canLogLunch}
            onPress={() => showAmountForm('lunch')}
            style={({ pressed }) => [styles.primary, !canLogLunch && styles.disabled, pressed && styles.pressed]}
          >
            <Text style={styles.primaryLabel}>Log lunch</Text>
          </Pressable>

          {today !== null && (
            <View style={styles.activity}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Recent lunches</Text>
              <View style={styles.entries}>
                {today.recent.length === 0 ? (
                  <Text style={styles.empty}>
                    {startingAllowance === null
                      ? 'Set your allowance to start logging lunch.'
                      : 'Your lunches will show up here.'}
                  </Text>
                ) : today.recent.map((lunch, index) => (
                  <View key={lunch.id} style={[styles.entry, index > 0 && styles.entryDivider]}>
                    <View style={styles.entryDetails}>
                      <Text style={styles.entryName}>Lunch</Text>
                      <Text style={styles.entryTime}>{lunchFormat.format(lunch.loggedAt)}</Text>
                    </View>
                    <Text style={styles.entryAmount}>{amount(-lunch.cents)}</Text>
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
        onShow={() => amountInput.current?.focus()}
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
              <Text accessibilityRole="header" style={styles.sectionTitle}>{formTitle}</Text>
              {form === 'allowance' && startingAllowance !== null && (
                <Text style={styles.secondary}>Your logged lunches will stay.</Text>
              )}
              <Text style={styles.inputLabel}>Amount in pesos</Text>
              <TextInput
                ref={amountInput}
                accessibilityLabel="Amount in pesos"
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
  metric: { flex: 1, gap: 3 },
  metricLabel: { color: '#D3E3D7', fontSize: 13 },
  metricValue: { color: white, fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'] },
  primary: { minHeight: 56, backgroundColor: lime, borderRadius: 18, marginTop: 14,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  primaryLabel: { color: ink, fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.8 },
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
  inputLabel: { color: ink, fontSize: 14, fontWeight: '600', marginTop: 10 },
  input: { minHeight: 58, borderRadius: 13, borderWidth: 1, borderColor: '#9AAE9B',
    backgroundColor: paper, color: ink, fontSize: 25, paddingHorizontal: 14, paddingVertical: 10 },
  error: { color: '#9D3025', fontSize: 13 },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  secondaryButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  saveButton: { minWidth: 90, minHeight: 48, marginTop: 0 },
});
