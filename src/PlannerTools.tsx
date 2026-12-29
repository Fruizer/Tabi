import { useRef, useState, type ReactNode } from 'react';
import {
  Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import type { Today } from './ledger';
import { addCustomCategory, allowanceBalance, releaseSetAside, saveSetAside,
  setNextBaon, setSchoolException, transferPocket } from './ledger';
import { chooseBackup, exportBackup, restoreBackup } from './backup';
import { dateFromKey, pocketLabels, shiftDate, type Pocket, type SchoolException, type SetAsideKind } from './planning';
import { amount, colors, parseAmount } from './presentation';
import { localDateKey } from './schoolWeek';
import { feedback, TapScale } from './motion';

const { ink, muted, green, lime, white, paper } = colors;
const friendlyDate = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });

export const plannerTitles = {
  pace: 'Next baon date',
  setAsides: 'Reserves and Ipon',
  pockets: 'Cash and GCash',
  exceptions: 'One-time school changes',
  categories: 'Spending categories',
  backup: 'Backup and restore',
};

export type PlannerTool = keyof typeof plannerTitles;
type Props = {
  tool: PlannerTool;
  today: Today;
  date: Date;
  onClose: () => void;
  onChanged: () => Promise<void>;
  onRestored: () => void;
};

export function DateField({ value, onChange, label, minimum, maximum }: {
  value: string | null;
  onChange: (date: string) => void;
  label: string;
  minimum?: Date;
  maximum?: Date;
}) {
  const [expanded, setExpanded] = useState(false);
  const picked = value ? dateFromKey(value) : minimum ?? maximum ?? new Date();
  const pickerValue = minimum && picked < minimum ? minimum : maximum && picked > maximum ? maximum : picked;
  function open() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: pickerValue, mode: 'date', minimumDate: minimum, maximumDate: maximum,
        onValueChange: (_, day) => onChange(localDateKey(day)),
      });
    } else {
      setExpanded((state) => !state);
    }
  }
  return (
    <>
      <Action label={value ? `${label} · ${friendlyDate.format(picked)}` : label} onPress={open} />
      {expanded && <DateTimePicker value={pickerValue} mode="date" minimumDate={minimum} maximumDate={maximum}
        onValueChange={(_, day) => { onChange(localDateKey(day)); setExpanded(false); }} />}
    </>
  );
}

export function Action({ label, onPress, primary = false, disabled = false }: {
  label: string; onPress: () => void; primary?: boolean; disabled?: boolean;
}) {
  return (
    <TapScale accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} surface={[styles.action, primary && styles.primary]}>
      <Text style={styles.actionText}>{label}</Text>
    </TapScale>
  );
}

export function ToolDialog({ title, onClose, children }: {
  title: string; onClose: () => void; children: ReactNode;
}) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.layout}>
          <View accessibilityViewIsModal style={styles.dialog}>
            <View style={styles.header}>
              <Text accessibilityRole="header" style={styles.title}>{title}</Text>
              <Pressable accessibilityRole="button" onPress={onClose} style={styles.close}>
                <Text style={styles.actionText}>Done</Text>
              </Pressable>
            </View>
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Field({ label, value, onChange, money = false, maxLength }: {
  label: string; value: string; onChange: (value: string) => void; money?: boolean; maxLength?: number;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange}
        keyboardType={money ? 'decimal-pad' : 'default'} maxLength={maxLength ?? (money ? 10 : 45)}
        style={styles.input} />
    </View>
  );
}

export function PlannerTools({ tool, today, date, onClose, onChanged, onRestored }: Props) {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState('');
  const [paceDate, setPaceDate] = useState(today.period?.nextBaonOn ?? null);
  const [name, setName] = useState('');
  const [money, setMoney] = useState('');
  const [target, setTarget] = useState('');
  const [setAside, setSetAside] = useState<{ kind: SetAsideKind; id?: number } | null>(null);
  const [pocket, setPocket] = useState<Pocket>('cash');
  const tomorrow = shiftDate(date, 1);
  const [exceptionDate, setExceptionDate] = useState(localDateKey(tomorrow));
  const [exceptionMode, setExceptionMode] = useState<SchoolException['mode']>('release');
  const [exceptionReason, setExceptionReason] = useState<NonNullable<SchoolException['reason']>>('online');

  async function run(operation: () => Promise<void>, notice: string, refresh = true) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      await operation();
      if (refresh) {
        feedback('confirm');
        await onChanged();
      }
      setMessage(notice);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Couldn’t save that change. Try again.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function editSetAside(kind: SetAsideKind, id?: number) {
    const item = today.setAsides.find((entry) => entry.id === id);
    setSetAside({ kind, id });
    setName(item?.name ?? '');
    setMoney(item ? String(item.cents / 100) : '');
    setTarget(item?.targetCents ? String(item.targetCents / 100) : '');
  }

  function saveAllocation() {
    if (!setAside) return;
    const cents = money.trim() === '' ? 0 : parseAmount(money);
    const targetCents = setAside.kind === 'goal' ? parseAmount(target) : null;
    if (!name.trim() || cents === null || (setAside.kind === 'goal' && !targetCents)) {
      setMessage('Enter a name and valid amounts.');
      return;
    }
    void run(async () => {
      await saveSetAside({ name: name.trim(), cents, kind: setAside.kind, targetCents }, setAside.id);
      setSetAside(null);
    }, 'Set-aside saved.');
  }

  function saveException() {
    const cents = exceptionMode === 'extra' ? parseAmount(money) : null;
    if (exceptionMode === 'extra' && cents === null) {
      setMessage('Enter the total fare for that day.');
      return;
    }
    if (exceptionDate < localDateKey(new Date())) {
      setMessage('Choose today or a future date.');
      return;
    }
    void run(() => setSchoolException(exceptionDate, exceptionMode, cents,
      exceptionMode === 'extra' ? null : exceptionReason), 'School exception saved.');
  }

  async function importFile() {
    await run(async () => {
      const backup = await chooseBackup();
      if (!backup) return;
      Alert.alert('Restore this backup?', 'This replaces the records currently on this phone.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Restore', style: 'destructive', onPress: () => void run(async () => {
          await restoreBackup(backup);
          onRestored();
        }, 'Backup restored.', false) },
      ], { cancelable: true });
    }, '', false);
  }

  const period = today.period;
  const gcash = period?.gcashCents ?? 0;
  const cash = period ? allowanceBalance(period) - gcash : 0;
  return (
    <ToolDialog title={plannerTitles[tool]} onClose={() => { if (!lock.current) onClose(); }}>
      {tool === 'pace' && (
        <>
          <Text style={styles.secondary}>Pick the day you expect more baon. Today will show a suggested amount to spend per day until then.</Text>
          <DateField value={paceDate} onChange={setPaceDate} label="Next baon" minimum={date} />
          <Action label="Save date" primary disabled={busy || !period || !paceDate} onPress={() => {
            if (period && paceDate) void run(() => setNextBaon(period.id, paceDate), 'Next baon date saved.');
          }} />
          {period?.nextBaonOn && <Action label="Clear date" disabled={busy} onPress={() => void run(async () => {
            await setNextBaon(period.id, null);
            setPaceDate(null);
          }, 'Next baon date cleared.')} />}
        </>
      )}

      {tool === 'pockets' && (
        <>
          <Text style={styles.metric}>Cash · {amount(cash)}</Text>
          <Text style={styles.metric}>GCash · {amount(gcash)}</Text>
          <Text style={styles.secondary}>Choose Cash or GCash when you log spending or add baon. Use a transfer when you move money between them.</Text>
          <Text style={styles.label}>Transfer between pockets</Text>
          <View style={styles.row}>
            <Action label={pocket === 'cash' ? '✓ Cash to GCash' : 'Cash to GCash'} onPress={() => setPocket('cash')} />
            <Action label={pocket === 'gcash' ? '✓ GCash to Cash' : 'GCash to Cash'} onPress={() => setPocket('gcash')} />
          </View>
          <Field label="Transfer amount" money value={money} onChange={setMoney} />
          <Action label="Record transfer" primary disabled={busy || !period} onPress={() => {
            const cents = parseAmount(money);
            if (!cents) { setMessage('Enter an amount above ₱0.'); return; }
            if (cents > (pocket === 'cash' ? cash : gcash)) {
              setMessage(`${pocketLabels[pocket]} has ${amount(pocket === 'cash' ? cash : gcash)} available.`);
              return;
            }
            void run(async () => { await transferPocket(pocket, cents); setMoney(''); }, 'Transfer recorded.');
          }} />
        </>
      )}

      {tool === 'setAsides' && (
        <>
          <Text style={styles.secondary}>Use a reserve for a planned cost and an Ipon goal for something you’re saving for. Both reduce what’s free to spend.</Text>
          {today.setAsides.map((item) => (
            <Action key={item.id} disabled={busy}
              label={`${item.name} · ${amount(item.cents)}${item.targetCents === null ? '' : ` of ${amount(item.targetCents)}`}`}
              onPress={() => editSetAside(item.kind, item.id)} />
          ))}
          {setAside ? (
            <>
              <Text style={styles.metric}>{setAside.kind === 'goal' ? 'Ipon goal' : 'Reserve'}</Text>
              <Field label="Name" value={name} onChange={setName} />
              <Field label={setAside.kind === 'goal' ? 'Saved so far' : 'Amount to reserve'}
                value={money} onChange={setMoney} money />
              {setAside.kind === 'goal' && <Field label="Target amount" value={target} onChange={setTarget} money />}
              <Action label={setAside.kind === 'goal' ? 'Save Ipon goal' : 'Save reserve'}
                primary disabled={busy} onPress={saveAllocation} />
              {setAside.id !== undefined && (
                <Action label={setAside.kind === 'goal' ? 'Release money and remove goal' : 'Release reserve'} disabled={busy} onPress={() => {
                  const id = setAside.id;
                  if (id !== undefined) void run(async () => {
                    await releaseSetAside(id);
                    setSetAside(null);
                  }, 'Set-aside released.');
                }} />
              )}
              <Action label="Cancel edit" disabled={busy} onPress={() => setSetAside(null)} />
            </>
          ) : (
            <View style={styles.row}>
              <Action label="New reserve" disabled={busy} onPress={() => editSetAside('reserve')} />
              <Action label="New Ipon goal" disabled={busy} onPress={() => editSetAside('goal')} />
            </View>
          )}
        </>
      )}

      {tool === 'exceptions' && (
        <>
          <Text style={styles.secondary}>Pick a date for an online class, cancellation, or extra campus day.</Text>
          {today.schoolExceptions.map((entry) => (
            <Action key={entry.dateKey} disabled={busy}
              label={`${friendlyDate.format(dateFromKey(entry.dateKey))} · ${entry.reason === 'online' ? 'Online class'
                : entry.reason === 'canceled' ? 'Class canceled' : exceptionLabel(entry.mode)}`}
              onPress={() => {
                setExceptionDate(entry.dateKey);
                setExceptionMode(entry.mode);
                setExceptionReason(entry.reason ?? 'online');
                setMoney(entry.fareCents === null ? '' : String(entry.fareCents / 100));
              }} />
          ))}
          <DateField value={exceptionDate} onChange={setExceptionDate} label="Date" minimum={date} />
          {(['release', 'keep', 'extra'] as const).map((mode) => (
            <Action key={mode} label={`${exceptionMode === mode ? '✓ ' : ''}${exceptionLabel(mode)}`}
              onPress={() => setExceptionMode(mode)} />
          ))}
          {exceptionMode !== 'extra' && (
            <View style={styles.row}>
              <Action label={`${exceptionReason === 'online' ? '✓ ' : ''}Online class`}
                onPress={() => setExceptionReason('online')} />
              <Action label={`${exceptionReason === 'canceled' ? '✓ ' : ''}Class canceled`}
                onPress={() => setExceptionReason('canceled')} />
            </View>
          )}
          {exceptionMode === 'extra' && <Field label="Total fare that day" money value={money} onChange={setMoney} />}
          <Action label="Save exception" primary disabled={busy} onPress={saveException} />
          {today.schoolExceptions.some((entry) => entry.dateKey === exceptionDate) && (
            <Action label="Remove this exception" disabled={busy}
              onPress={() => void run(() => setSchoolException(exceptionDate, null, null), 'School exception removed.')} />
          )}
        </>
      )}

      {tool === 'categories' && (
        <>
          <Text style={styles.secondary}>New categories appear when you log an expense.</Text>
          <Text style={styles.secondary}>{today.categories.map((entry) => entry.name).join(' · ')}</Text>
          <Field label="New category name" value={name} onChange={setName} />
          <Action label="Add category" primary disabled={busy || !name.trim()} onPress={() => void run(async () => {
            await addCustomCategory(name.trim());
            setName('');
          }, 'Category added. Set a usual price from Log an expense.')} />
        </>
      )}

      {tool === 'backup' && (
        <>
          <Text style={styles.secondary}>Save a backup file to your phone, or restore one you already saved.</Text>
          <Action label="Save backup file" primary disabled={busy}
            onPress={() => void run(() => exportBackup(Platform.OS === 'android'), 'Backup saved.', false)} />
          <Action label="Restore from file" disabled={busy} onPress={() => void importFile()} />
        </>
      )}
      {message !== '' && <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>}
      {busy && <Text accessibilityLiveRegion="polite" style={styles.secondary}>Working…</Text>}
    </ToolDialog>
  );
}

function exceptionLabel(mode: SchoolException['mode']) {
  if (mode === 'extra') return 'Extra campus day';
  return mode === 'keep' ? 'No campus · keep fare' : 'No campus · release fare';
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#14241BBB' },
  layout: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  dialog: { width: '100%', maxWidth: 440, backgroundColor: white, borderRadius: 24, padding: 20, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { color: ink, fontSize: 23, fontWeight: '700', flexShrink: 1 },
  close: { minHeight: 44, justifyContent: 'center', paddingLeft: 8 },
  action: { minHeight: 46, paddingVertical: 8, paddingHorizontal: 11, justifyContent: 'center',
    borderRadius: 11, backgroundColor: '#E7EEE3', flexShrink: 1 },
  actionText: { color: green, fontSize: 15, fontWeight: '600' },
  primary: { backgroundColor: lime },
  field: { gap: 4 },
  label: { color: ink, fontSize: 14, fontWeight: '600' },
  input: { color: ink, fontSize: 17, minHeight: 48, paddingHorizontal: 12, borderRadius: 11,
    borderWidth: 1, borderColor: '#A6B3A4', backgroundColor: paper },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { color: ink, fontSize: 18, fontWeight: '700' },
  secondary: { color: muted, fontSize: 14, lineHeight: 19 },
  message: { color: green, fontSize: 14, fontWeight: '600' },
});
