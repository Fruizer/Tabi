import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { IponCard } from './IponCard';
import { PressFeedback } from './motion';
import { amount, parseAmount } from './presentation';
import { fareReserve, schoolDays } from './schoolWeek';
import { ActivityRow } from './TabiUI';
import { themedStyles, ThemedTextInput } from './theme';

const practiceMonday = new Date(2026, 0, 5, 12);
const goalTarget = 30000;
const fieldLabels = {
  allowance: 'Starting baon', fare: 'Round-trip fare per day', lunch: 'Lunch amount', ipon: 'Amount to set aside',
};
type MoneyField = keyof typeof fieldLabels;
type Stage = { id: string; step: number; tab: string; title: string; hint: string; action?: string; field?: MoneyField };
const stages: readonly Stage[] = [
  { id: 'allowance', step: 1, tab: 'Today', title: 'Set your baon', hint: 'Try a starting allowance of ₱500, or enter your own amount.',
    action: 'Set allowance', field: 'allowance' },
  { id: 'plan', step: 2, tab: 'Today', title: 'Protect your fare', hint: 'Open Plan to choose the days you travel to school.', action: 'Open Plan' },
  { id: 'fare', step: 2, tab: 'Plan', title: 'Plan your pamasahe', hint: 'Pick at least one school day and enter the fare for a round trip.',
    action: 'Save school schedule', field: 'fare' },
  { id: 'expense', step: 3, tab: 'Today', title: 'Log something you spent', hint: 'Your fare is set aside. Try recording a lunch expense.', action: 'Log an expense' },
  { id: 'category', step: 3, tab: 'Log an expense', title: 'Choose a category', hint: 'Tap Lunch for this practice expense.', action: 'Lunch' },
  { id: 'lunch', step: 3, tab: 'Log an expense', title: 'Add the lunch amount', hint: 'Try logging ₱70 paid in cash.', action: 'Log lunch', field: 'lunch' },
  { id: 'ipon', step: 4, tab: 'Today', title: 'Try setting money aside', hint: 'Tap Ipon to start saving for school supplies.' },
  { id: 'goal', step: 4, tab: 'Ipon', title: 'Put money toward your goal', hint: 'Try setting aside ₱50 for a ₱300 goal.', action: 'Save to Ipon', field: 'ipon' },
  { id: 'history', step: 5, tab: 'Today', title: 'Find your lunch entry', hint: 'Open History to see the expense you just logged.', action: 'Open History' },
  { id: 'review', step: 5, tab: 'History', title: 'Review your activity', hint: 'Your lunch is here. In Tabi, tap a spending entry to fix its amount or date.' },
];

export function TabiTour({ replaying, onClose }: { replaying: boolean; onClose: () => void }) {
  const { colors, styles } = useStyles();
  const [index, setIndex] = useState(0);
  const [drafts, setDrafts] = useState({ allowance: '500', fare: '80', lunch: '70', ipon: '50' });
  const [schoolDaysPicked, setSchoolDaysPicked] = useState<number[]>([]);
  const [practiceTime] = useState(Date.now);
  const stage = stages[index];
  const field = stage.field;
  const parsed = field ? parseAmount(drafts[field]) : null;
  const last = stage.id === 'review';
  const canAdvance = (!field || (parsed !== null && parsed > 0))
    && (stage.id !== 'fare' || schoolDaysPicked.length > 0);
  const allowance = parseAmount(drafts.allowance) ?? 0;
  const { reserved } = fareReserve(practiceMonday, {
    fareCents: parseAmount(drafts.fare) ?? 0, onsiteDays: schoolDaysPicked, dayFares: {},
  }, 0, []);
  const reservedFare = stage.step > 2 ? reserved : 0;
  const lunch = stage.step > 3 ? parseAmount(drafts.lunch) ?? 0 : 0;
  const ipon = stage.step === 5 ? parseAmount(drafts.ipon) ?? 0 : 0;
  const free = allowance - reservedFare - lunch - ipon;

  function close() {
    Keyboard.dismiss();
    onClose();
  }

  function back() {
    if (index === 0) close();
    else {
      Keyboard.dismiss();
      setIndex((current) => current === index ? current - 1 : current);
    }
  }

  function advance() {
    if (!canAdvance) return;
    if (last) close();
    else {
      Keyboard.dismiss();
      setIndex((current) => current === index ? current + 1 : current);
    }
  }

  return (
    <Modal onRequestClose={back}>
      <SafeAreaProvider style={styles.screen}>
        <SafeAreaView style={styles.screen}>
          <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={styles.header}>
              <View style={styles.headerCopy}>
                <Text style={styles.kicker}>Practice tour · {stage.step} of 5</Text>
                <Text style={styles.headerTitle}>{stage.tab}</Text>
              </View>
              <PressFeedback accessibilityRole="button" onPress={close} surface={styles.secondaryButton}>
                <Text style={styles.secondaryLabel}>Skip tour</Text>
              </PressFeedback>
            </View>
            <ScrollView key={stage.id} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
              <View style={styles.intro}>
                <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>{stage.title}</Text>
                <Text style={styles.detail}>{stage.hint}</Text>
              </View>
              {stage.id === 'allowance' && (
                <Text style={styles.practiceNote}>This practice uses sample records.</Text>
              )}
              {stage.id === 'fare' && (
                <View style={styles.days} accessibilityRole="group" accessibilityLabel="School days">
                  {schoolDays.map((day, dayIndex) => {
                    const selected = schoolDaysPicked.includes(dayIndex);
                    return (
                      <PressFeedback key={day} accessibilityRole="checkbox" accessibilityLabel={day}
                        accessibilityState={{ checked: selected }}
                        onPress={() => setSchoolDaysPicked((current) => current.includes(dayIndex)
                          ? current.filter((value) => value !== dayIndex) : [...current, dayIndex])}
                        surface={[styles.day, selected && styles.daySelected]}>
                        <Text style={[styles.dayLabel, selected && styles.selectedLabel]}>{day.slice(0, 3)}</Text>
                      </PressFeedback>
                    );
                  })}
                </View>
              )}
              {field && (
                <View style={styles.field}>
                  <Text style={styles.label}>{fieldLabels[field]}</Text>
                  <View style={styles.inputRow}>
                    <Text accessible={false} style={styles.peso}>₱</Text>
                    <ThemedTextInput accessibilityLabel={`${fieldLabels[field]} in pesos`} value={drafts[field]}
                      onChangeText={(value) => setDrafts((current) => ({ ...current, [field]: value }))}
                      keyboardType="decimal-pad" returnKeyType="done" onSubmitEditing={advance}
                      maxLength={10} style={styles.input} />
                  </View>
                  {stage.id === 'fare' && schoolDaysPicked.length > 0 && (
                    <Text accessibilityLiveRegion="polite" style={styles.detail}>{amount(reserved)} reserved this week</Text>
                  )}
                </View>
              )}
              {stage.step > 1 && stage.id !== 'fare' && stage.tab === 'Today' && (
                <View style={styles.wallet}>
                  <Text style={styles.walletLabel}>Free to spend</Text>
                  <Text adjustsFontSizeToFit numberOfLines={1} style={styles.walletAmount}>{amount(Math.max(0, free))}</Text>
                  {free < 0 && <Text style={styles.walletLabel}>{amount(-free)} short after set-asides</Text>}
                  {reservedFare > 0 && <Text style={styles.walletLabel}>{amount(reservedFare)} reserved for fare</Text>}
                  {lunch > 0 && <Text style={styles.walletLabel}>{amount(lunch)} spent on lunch</Text>}
                  {ipon > 0 && <Text style={styles.walletLabel}>{amount(ipon)} saved toward school supplies</Text>}
                </View>
              )}
              {stage.id === 'ipon' && <IponCard setAsides={[]} disabled={false} onPress={advance} />}
              {stage.id === 'history' && (
                <Text style={styles.detail}>{amount(ipon)} of {amount(goalTarget)} saved for your Ipon goal.</Text>
              )}
              {last && (
                <View style={styles.activity}>
                  <ActivityRow entry={{ id: 1, kind: 'lunch', pocket: 'cash', cents: lunch, loggedAt: practiceTime }} />
                </View>
              )}
            </ScrollView>
            <View style={styles.actions}>
              {index > 0 && (
                <PressFeedback accessibilityRole="button" onPress={back} surface={styles.secondaryButton}>
                  <Text style={styles.secondaryLabel}>Back</Text>
                </PressFeedback>
              )}
              {(stage.action || last) && (
                <PressFeedback accessibilityRole="button" accessibilityState={{ disabled: !canAdvance }}
                  disabled={!canAdvance} onPress={advance} style={styles.nextSlot} surface={styles.next}>
                  {stage.id === 'category' && (
                    <Ionicons name="restaurant-outline" size={18} color={colors.onPrimary} importantForAccessibility="no" />
                  )}
                  <Text style={styles.nextLabel}>{last ? (replaying ? 'Done' : 'Get started') : stage.action}</Text>
                </PressFeedback>
              )}
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const useStyles = themedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { width: '100%', maxWidth: 540, alignSelf: 'center', flexDirection: 'row', flexWrap: 'wrap',
    alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 22, paddingVertical: 12 },
  headerCopy: { flex: 1, minWidth: 145, gap: 2 },
  kicker: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  headerTitle: { color: colors.text, fontSize: 20, fontWeight: '800' },
  content: { width: '100%', maxWidth: 540, alignSelf: 'center', paddingHorizontal: 22, paddingVertical: 20, gap: 16 },
  intro: { gap: 6 },
  title: { color: colors.text, fontSize: 29, fontWeight: '800', letterSpacing: -0.7 },
  detail: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  practiceNote: { color: colors.accent, fontSize: 14, fontWeight: '600' },
  wallet: { padding: 18, gap: 4, borderRadius: 20, backgroundColor: colors.hero },
  walletLabel: { color: colors.heroMuted, fontSize: 14, lineHeight: 20 },
  walletAmount: { color: colors.onHero, fontSize: 38, fontWeight: '800', fontVariant: ['tabular-nums'] },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  day: { minWidth: 47, minHeight: 48, paddingHorizontal: 8, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.outline },
  daySelected: { borderColor: colors.selected, backgroundColor: colors.selected },
  dayLabel: { color: colors.text, fontSize: 14, fontWeight: '600' },
  selectedLabel: { color: colors.onSelected },
  field: { gap: 7 },
  label: { color: colors.text, fontSize: 15, fontWeight: '700' },
  inputRow: { minHeight: 60, borderRadius: 14, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.outline,
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface },
  input: { flex: 1, minWidth: 0, minHeight: 52, color: colors.text, fontSize: 24, fontWeight: '700' },
  peso: { color: colors.accent, fontSize: 22, fontWeight: '700' },
  activity: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.line },
  actions: { width: '100%', maxWidth: 540, alignSelf: 'center', flexDirection: 'row', alignItems: 'stretch',
    flexWrap: 'wrap', gap: 8, paddingHorizontal: 22, paddingVertical: 12 },
  secondaryButton: { minHeight: 48, paddingHorizontal: 10, justifyContent: 'center' },
  secondaryLabel: { color: colors.accent, fontSize: 15, fontWeight: '700' },
  nextSlot: { flexGrow: 1, flexBasis: 125 },
  next: { minHeight: 50, flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 10, gap: 7,
    flexDirection: 'row', flexWrap: 'wrap', backgroundColor: colors.primary, borderRadius: 14 },
  nextLabel: { color: colors.onPrimary, fontSize: 16, fontWeight: '700', textAlign: 'center' },
}));
