import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { Today } from './ledger';
import { dateFromKey } from './planning';
import { localDateKey, schoolDays } from './schoolWeek';
import { amount, colors } from './presentation';
import { line, PageHeading, tint } from './TabiUI';
import type { PlannerTool } from './PlannerTools';

const { white, ink, muted, green } = colors;
export type PlanAction = 'allowance' | 'newAllowance' | 'topUp' | 'schedule' | 'noCampus';

type Props = {
  today: Today | null;
  balance: number | null;
  reservedToday: number;
  date: Date;
  disabled: boolean;
  onAction: (action: PlanAction) => void;
  onTool: (tool: PlannerTool) => void;
};

export function PlanView({ today, balance, reservedToday, date, disabled, onAction, onTool }: Props) {
  const period = today?.period;
  const schedule = today?.fareSchedule;
  const onsite = schoolDays.filter((_, index) => schedule?.onsiteDays.includes(index))
    .map((day) => day.slice(0, 3)).join(', ');
  const campusOverride = today?.dateKey === localDateKey(date) ? today.campusOverride : null;
  const variedFares = schedule?.onsiteDays.some((day) => schedule.dayFares[day] != null);

  function action(label: string, form: PlanAction, divided = false, detail?: string) {
    return (
      <Pressable accessibilityRole="button" disabled={disabled}
        onPress={() => onAction(form)}
        style={({ pressed }) => [styles.action, divided && styles.divided, pressed && styles.pressed]}>
        <View style={styles.actionCopy}>
          <Text style={styles.actionLabel}>{label}</Text>
          {detail && <Text style={styles.actionDetail}>{detail}</Text>}
        </View>
        <Ionicons name="chevron-forward" color={muted} size={16} importantForAccessibility="no" />
      </Pressable>
    );
  }

  function tool(key: PlannerTool, label: string, detail: string,
    icon: React.ComponentProps<typeof Ionicons>['name'], divided = false) {
    return (
      <Pressable accessibilityRole="button" disabled={disabled}
        onPress={() => onTool(key)}
        style={({ pressed }) => [styles.action, divided && styles.divided, pressed && styles.pressed]}>
        <View style={styles.actionIcon}>
          <Ionicons name={icon} size={18} color={green} importantForAccessibility="no" />
        </View>
        <View style={styles.actionCopy}>
          <Text style={styles.actionLabel}>{label}</Text>
          <Text style={styles.actionDetail}>{detail}</Text>
        </View>
        <Ionicons name="chevron-forward" color={muted} size={16} importantForAccessibility="no" />
      </Pressable>
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <PageHeading title="Plan" subtitle="Set up your baon and school week." />
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>Allowance</Text>
        <View style={styles.group}>
          {period ? (
            <>
              <View style={styles.summary}>
                <Text style={styles.balance}>{amount(balance ?? 0)} left</Text>
                <Text style={styles.secondary}>{amount(period.startingCents + period.carriedCents)} to start · {amount(period.spent)} spent</Text>
                {period.addedCents > 0 && <Text style={styles.secondary}>{amount(period.addedCents)} extra baon</Text>}
              </View>
              {tool('pace', 'Next baon date', period.nextBaonOn
                ? `Due ${dateFromKey(period.nextBaonOn).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })} · Sets your daily pace`
                : 'Pick a date to get a daily spending pace.', 'calendar-outline', true)}
              {action('Edit starting allowance', 'allowance', true, 'Correct the baon you started with.')}
              {action('Start new allowance', 'newAllowance', true, 'Close this period and decide what to carry over.')}
            </>
          ) : action('Set allowance', 'allowance')}
        </View>
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>Pamasahe</Text>
        <View style={styles.group}>
          <View style={styles.summary}>
            <Text style={styles.summaryTitle}>{onsite || 'School days'}</Text>
            <Text style={styles.secondary}>
              {onsite && schedule ? `${variedFares ? 'Fare varies by day' : `${amount(schedule.fareCents)} per school day`} · ${amount(reservedToday)} set aside today`
                : 'Choose the days you need to set aside fare.'}
            </Text>
            {campusOverride && (
              <Text style={styles.secondary}>
                {campusOverride === 'keep' ? 'No campus today · fare kept as a buffer' : 'No campus today · remaining fare released'}
              </Text>
            )}
          </View>
          {action(onsite ? 'Edit school days and fare' : 'Set school days and fare', 'schedule', true)}
          {tool('exceptions', 'One-time school changes', 'Plan for an online class, cancellation, or extra campus day.',
            'calendar-clear-outline', true)}
        </View>
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>Money tools</Text>
        <View style={styles.group}>
          {tool('setAsides', 'Reserves and Ipon', 'Set money aside for bills, plans, or a savings goal.', 'bookmark-outline')}
          {tool('pockets', 'Cash and GCash', 'Check each balance or record a transfer.', 'wallet-outline', true)}
        </View>
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>App settings</Text>
        <View style={styles.group}>
          {tool('categories', 'Spending categories', 'Create your own labels for expenses.', 'pricetag-outline')}
          {tool('backup', 'Backup and restore', 'Save a copy of your records or load a backup file.', 'folder-outline', true)}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  page: { width: '100%', maxWidth: 540, alignSelf: 'center', paddingHorizontal: 22,
    paddingTop: 21, paddingBottom: 26, gap: 21 },
  section: { gap: 9 },
  heading: { color: ink, fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  group: { backgroundColor: white, borderRadius: 17, borderWidth: StyleSheet.hairlineWidth, borderColor: line },
  summary: { padding: 15, gap: 4 },
  balance: { color: ink, fontSize: 25, fontWeight: '700', letterSpacing: -0.5,
    fontVariant: ['tabular-nums'] },
  summaryTitle: { color: ink, fontSize: 16, fontWeight: '700' },
  secondary: { color: muted, fontSize: 14, lineHeight: 20 },
  action: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    minHeight: 49, paddingHorizontal: 15, paddingVertical: 10, gap: 12 },
  actionLabel: { color: green, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  actionCopy: { flex: 1, gap: 3 },
  actionDetail: { color: muted, fontSize: 13, lineHeight: 18 },
  actionIcon: { width: 34, height: 34, backgroundColor: tint, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center' },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: line },
  pressed: { opacity: 0.7 },
});
