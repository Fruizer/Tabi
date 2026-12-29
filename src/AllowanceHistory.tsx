import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  allowanceBalance, readAllowanceHistory, readPeriodActivity,
  type Activity, type AllowancePeriod, type Expense,
} from './ledger';
import { amount, colors } from './presentation';
import { ActivityRow, line, PageHeading } from './TabiUI';

const { paper, ink, muted, green, white } = colors;
const periodDate = new Intl.DateTimeFormat('en-PH', {
  month: 'short', day: 'numeric', year: 'numeric',
});

function periodLabel(period: AllowancePeriod) {
  const start = periodDate.format(period.startedAt);
  if (period.closedAt === null) return `Since ${start}`;
  const end = periodDate.format(period.closedAt);
  return start === end ? start : `${start} – ${end}`;
}

type Props = {
  periodId: number | null;
  onSelectPeriod: (id: number | null) => void;
  onEditExpense: (expense: Expense) => void;
  revision: number;
};

export function AllowanceHistory({ periodId, onSelectPeriod, onEditExpense, revision }: Props) {
  const [periods, setPeriods] = useState<AllowancePeriod[] | null>(null);
  const [entries, setEntries] = useState<Activity[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [request, setRequest] = useState(0);
  const selected = periods?.find((period) => period.id === periodId);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const history = await readAllowanceHistory();
        const activity = periodId === null ? null : await readPeriodActivity(periodId);
        if (!active) return;
        setPeriods(history);
        setEntries(activity);
        setFailed(false);
      } catch (error) {
        console.warn('Tabi could not read allowance history.', error);
        if (active) setFailed(true);
      }
    }
    void load();
    return () => { active = false; };
  }, [request, revision, periodId]);

  function openPeriod(period: AllowancePeriod) {
    setFailed(false);
    setEntries(null);
    onSelectPeriod(period.id);
  }

  const unavailable = failed ? (
    <View style={styles.state}>
      <Text style={styles.secondary}>Couldn’t load this history.</Text>
      <Pressable accessibilityRole="button" style={styles.control} onPress={() => {
        setFailed(false);
        setRequest((value) => value + 1);
      }}>
        <Text style={styles.controlLabel}>Try again</Text>
      </Pressable>
    </View>
  ) : (
    <Text accessibilityLiveRegion="polite" style={styles.stateText}>Opening your history…</Text>
  );

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        {periodId !== null && (
            <Pressable accessibilityRole="button" style={styles.back} onPress={() => onSelectPeriod(null)}>
              <Ionicons name="chevron-back" color={green} size={18} importantForAccessibility="no" />
              <Text style={styles.controlLabel}>History</Text>
            </Pressable>
        )}
        <PageHeading title={periodId === null ? 'History' : 'Allowance details'} />
      </View>
      {periodId !== null ? (
            failed || entries === null || !selected ? unavailable : (
              <FlatList
                contentContainerStyle={styles.list}
                data={entries}
                keyExtractor={(entry) => `${entry.kind}-${entry.id}`}
                ListHeaderComponent={<PeriodSummary period={selected} />}
                ListEmptyComponent={<Text style={styles.stateText}>No expenses or extra baon recorded.</Text>}
                renderItem={({ item }) => (
                  <View style={styles.activityRow}>
                    <ActivityRow entry={item} onEdit={onEditExpense} />
                  </View>
                )}
              />
            )
          ) : (
            failed || periods === null ? unavailable : (
              <FlatList
                contentContainerStyle={styles.list}
                data={periods}
                keyExtractor={(period) => String(period.id)}
                ListEmptyComponent={<Text style={styles.stateText}>Your allowance periods will appear here.</Text>}
                renderItem={({ item }) => (
                  <Pressable accessibilityRole="button" onPress={() => openPeriod(item)}
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>{item.closedAt === null ? 'Current allowance' : 'Closed allowance'}</Text>
                      <Text style={styles.secondary}>{periodLabel(item)}</Text>
                    </View>
                    <Text style={styles.value}>{amount(allowanceBalance(item))}</Text>
                    <Ionicons name="chevron-forward" color={muted} size={16} importantForAccessibility="no" />
                  </Pressable>
                )}
              />
            )
      )}
    </View>
  );
}

function PeriodSummary({ period }: { period: AllowancePeriod }) {
  const figures = [
    ['Starting baon', period.startingCents],
    ['Carried over', period.carriedCents],
    ['Extra baon', period.addedCents],
    ...(period.correctionCents ? [['Balance corrections', period.correctionCents] as const] : []),
    ['Spent', period.spent],
    [period.closedAt === null ? 'Balance' : 'Balance at close', allowanceBalance(period)],
  ] as const;
  return (
    <View style={styles.summary}>
      <Text style={styles.secondary}>{periodLabel(period)}</Text>
      {figures.map(([label, cents]) => (
        <View key={label} style={styles.summaryRow}>
          <Text style={styles.rowTitle}>{label}</Text>
          <Text style={styles.value}>{amount(cents)}</Text>
        </View>
      ))}
      <Text accessibilityRole="header" style={styles.activityTitle}>Activity</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  header: { width: '100%', maxWidth: 540, alignSelf: 'center', paddingHorizontal: 22,
    paddingTop: 21, paddingBottom: 14 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44, gap: 4 },
  control: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 12 },
  controlLabel: { color: green, fontSize: 15, fontWeight: '700' },
  list: { width: '100%', maxWidth: 540, alignSelf: 'center', paddingHorizontal: 22, paddingBottom: 24, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: white, borderRadius: 16,
    paddingHorizontal: 14, paddingVertical: 13, gap: 8,
    borderWidth: StyleSheet.hairlineWidth, borderColor: line },
  rowText: { flex: 1, gap: 4 },
  rowTitle: { color: ink, fontSize: 15, fontWeight: '600' },
  secondary: { color: muted, fontSize: 14 },
  value: { color: ink, fontSize: 15, fontWeight: '700', flexShrink: 1, textAlign: 'right',
    fontVariant: ['tabular-nums'] },
  activityRow: { backgroundColor: white, borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth, borderColor: line },
  pressed: { opacity: 0.75 },
  summary: { gap: 10, paddingVertical: 8 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  activityTitle: { color: ink, fontSize: 20, fontWeight: '700', marginTop: 10 },
  state: { alignItems: 'center', marginTop: 22 },
  stateText: { color: muted, textAlign: 'center', padding: 14 },
});
