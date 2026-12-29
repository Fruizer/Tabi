import { useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  allowanceBalance, readAllowanceHistory, readPeriodActivity,
  type Activity, type AllowancePeriod,
} from './ledger';
import { activityAmount, activityDate, activityLabels, amount, colors } from './presentation';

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

export function AllowanceHistory({ onClose }: { onClose: () => void }) {
  const [periods, setPeriods] = useState<AllowancePeriod[] | null>(null);
  const [selected, setSelected] = useState<AllowancePeriod | null>(null);
  const [entries, setEntries] = useState<Activity[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [request, setRequest] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (selected) {
          const activity = await readPeriodActivity(selected.id);
          if (active) setEntries(activity);
        } else {
          const history = await readAllowanceHistory();
          if (active) setPeriods(history);
        }
      } catch (error) {
        console.warn('Tabi could not read allowance history.', error);
        if (active) setFailed(true);
      }
    }
    void load();
    return () => { active = false; };
  }, [request, selected]);

  function back() {
    if (!selected) {
      onClose();
      return;
    }
    setEntries(null);
    setFailed(false);
    setSelected(null);
  }

  function openPeriod(period: AllowancePeriod) {
    setFailed(false);
    setEntries(null);
    setSelected(period);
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
    <Modal animationType="slide" navigationBarTranslucent onRequestClose={back} statusBarTranslucent>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>{selected ? 'Allowance details' : 'Allowance history'}</Text>
            <Pressable accessibilityRole="button" style={styles.control} onPress={back}>
              <Text style={styles.controlLabel}>{selected ? 'Back' : 'Done'}</Text>
            </Pressable>
          </View>
          {selected ? (
            entries === null ? unavailable : (
              <FlatList
                contentContainerStyle={styles.list}
                data={entries}
                keyExtractor={(entry) => `${entry.kind}-${entry.id}`}
                ListHeaderComponent={<PeriodSummary period={selected} />}
                ListEmptyComponent={<Text style={styles.stateText}>No expenses or extra baon recorded.</Text>}
                renderItem={({ item }) => (
                  <View style={styles.row}>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>{activityLabels[item.kind]}</Text>
                      <Text style={styles.secondary}>{activityDate.format(item.loggedAt)}</Text>
                    </View>
                    <Text style={styles.value}>{activityAmount(item)}</Text>
                  </View>
                )}
              />
            )
          ) : (
            periods === null ? unavailable : (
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
                    <Text style={styles.value}>{amount(allowanceBalance(item))} left</Text>
                  </Pressable>
                )}
              />
            )
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function PeriodSummary({ period }: { period: AllowancePeriod }) {
  const figures = [
    ['Starting baon', period.startingCents],
    ['Carried over', period.carriedCents],
    ['Extra baon', period.addedCents],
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: 10, paddingHorizontal: 22, paddingTop: 12, paddingBottom: 8 },
  title: { color: ink, fontSize: 25, fontWeight: '700', flexShrink: 1 },
  control: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 12 },
  controlLabel: { color: green, fontSize: 15, fontWeight: '700' },
  list: { width: '100%', maxWidth: 540, alignSelf: 'center', paddingHorizontal: 22, paddingBottom: 24, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: white, borderRadius: 16,
    paddingHorizontal: 14, paddingVertical: 13, gap: 8 },
  rowText: { flex: 1, gap: 4 },
  rowTitle: { color: ink, fontSize: 15, fontWeight: '600' },
  secondary: { color: muted, fontSize: 14 },
  value: { color: ink, fontSize: 15, fontWeight: '700', flexShrink: 1, textAlign: 'right',
    fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.75 },
  summary: { gap: 10, paddingVertical: 8 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  activityTitle: { color: ink, fontSize: 20, fontWeight: '700', marginTop: 10 },
  state: { alignItems: 'center', marginTop: 22 },
  stateText: { color: muted, textAlign: 'center', padding: 14 },
});
