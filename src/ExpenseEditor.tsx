import { useRef, useState } from 'react';
import {
  Alert, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { deleteExpense, updateExpense, type Expense } from './ledger';
import { activityLabel, colors, parseAmount } from './presentation';
import { PocketPicker } from './TabiUI';

const { paper, ink, green, lime, white } = colors;
const dateLabel = new Intl.DateTimeFormat('en-PH', {
  weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
});

type Props = {
  expense: Expense;
  onClose: () => void;
  onChanged: () => void;
};

export function ExpenseEditor({ expense, onClose, onChanged }: Props) {
  const [draft, setDraft] = useState(String(expense.cents / 100));
  const [date, setDate] = useState(() => new Date(expense.loggedAt));
  const [pocket, setPocket] = useState(expense.pocket);
  const [showPicker, setShowPicker] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const label = activityLabel(expense);

  function changeDate() {
    Keyboard.dismiss();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: date,
        mode: 'date',
        maximumDate: new Date(),
        onValueChange: (_event, nextDate) => setDate(nextDate),
      });
    } else {
      setShowPicker((open) => !open);
    }
  }

  async function change(operation: () => Promise<boolean>, failure: string) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      if (await operation()) {
        onChanged();
      } else {
        setError('This entry changed. Close it and open it again.');
      }
    } catch (cause) {
      console.warn('Tabi could not change the expense.', cause);
      setError(failure);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  function save() {
    const cents = parseAmount(draft);
    if (cents === null || cents === 0) {
      setError('Enter an amount above ₱0 with up to two decimal places.');
      return;
    }
    void change(() => updateExpense(expense, cents, date, pocket), 'Couldn’t save the changes. Try again.');
  }

  function confirmDelete() {
    Keyboard.dismiss();
    Alert.alert(`Delete ${label.toLowerCase()} entry?`, 'Your balance will update to reflect the removed expense.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive',
        onPress: () => void change(() => deleteExpense(expense), 'Couldn’t delete the entry. Try again.') },
    ], { cancelable: true });
  }

  function close() {
    if (!busy.current) onClose();
  }

  return (
    <Modal animationType="fade" onRequestClose={close} transparent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <ScrollView contentContainerStyle={styles.layout} keyboardShouldPersistTaps="handled">
          <View accessibilityViewIsModal style={styles.dialog}>
            <Text accessibilityRole="header" style={styles.title}>Edit {label.toLowerCase()}</Text>
            <Text style={styles.label}>Amount in pesos</Text>
            <TextInput
              accessibilityLabel="Amount in pesos"
              editable={!saving}
              keyboardType="decimal-pad"
              maxLength={10}
              onChangeText={(value) => {
                setDraft(value);
                setError('');
              }}
              selectTextOnFocus
              style={styles.input}
              value={draft}
            />
            <Text style={styles.label}>Paid from</Text>
            <PocketPicker pocket={pocket} onChange={setPocket} disabled={saving} />
            <Text style={styles.label}>Date paid</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Change date, ${dateLabel.format(date)}`}
              disabled={saving}
              onPress={changeDate}
              style={({ pressed }) => [styles.dateButton, pressed && styles.pressed]}
            >
              <Text style={styles.date}>{dateLabel.format(date)}</Text>
              <Text style={styles.action}>Change</Text>
            </Pressable>
            {showPicker && (
              <DateTimePicker
                value={date}
                mode="date"
                maximumDate={new Date()}
                onValueChange={(_event, nextDate) => {
                  setDate(nextDate);
                  setShowPicker(false);
                }}
              />
            )}
            {error !== '' && <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Delete ${expense.kind} entry`}
                disabled={saving}
                onPress={confirmDelete}
                style={styles.actionButton}
              >
                <Text style={styles.error}>Delete</Text>
              </Pressable>
              <View style={styles.saveActions}>
                <Pressable accessibilityRole="button" disabled={saving} onPress={close} style={styles.actionButton}>
                  <Text style={styles.action}>Cancel</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={saving} onPress={save}
                  style={[styles.actionButton, styles.save]}>
                  <Text style={styles.action}>{saving ? 'Saving…' : 'Save'}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#14241BBB' },
  layout: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 22 },
  dialog: { width: '100%', maxWidth: 400, backgroundColor: white, borderRadius: 24, padding: 22, gap: 8 },
  title: { color: ink, fontSize: 21, fontWeight: '700' },
  label: { color: ink, fontSize: 14, fontWeight: '600', marginTop: 10 },
  input: { minHeight: 58, borderRadius: 13, borderWidth: 1, borderColor: '#9AAE9B',
    backgroundColor: paper, color: ink, fontSize: 25, paddingHorizontal: 14, paddingVertical: 10 },
  dateButton: { minHeight: 48, borderRadius: 13, borderWidth: 1, borderColor: '#9AAE9B',
    backgroundColor: paper, padding: 12, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', gap: 8 },
  date: { color: ink, fontSize: 15, flexShrink: 1 },
  action: { color: green, fontSize: 15, fontWeight: '700' },
  error: { color: '#9D3025', fontSize: 14, fontWeight: '600' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap',
    alignItems: 'center', gap: 4, marginTop: 8 },
  saveActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  actionButton: { minHeight: 48, minWidth: 48, paddingHorizontal: 10, justifyContent: 'center', alignItems: 'center' },
  save: { borderRadius: 16, backgroundColor: lime, minWidth: 74 },
  pressed: { opacity: 0.8 },
});
