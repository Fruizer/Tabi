import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { categoryName } from './categories';
import { readWeeklyRecap } from './ledger';
import { shiftDate } from './planning';
import { amount, colors } from './presentation';
import { Action, ToolDialog } from './PlannerTools';

const dateFormat = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' });
type Recap = Awaited<ReturnType<typeof readWeeklyRecap>>;

export function WeeklyRecap({ date, onClose }: { date: Date; onClose: () => void }) {
  const [offset, setOffset] = useState(0);
  const [recap, setRecap] = useState<Recap | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void readWeeklyRecap(shiftDate(date, offset * 7)).then((result) => {
      if (active) setRecap(result);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [date, offset, attempt]);

  function changeWeek(direction: number) {
    setRecap(null);
    setFailed(false);
    setOffset((value) => Math.min(0, value + direction));
  }

  return (
    <ToolDialog title="Weekly recap" onClose={onClose}>
      <View style={styles.controls}>
        <Action label="Previous week" onPress={() => changeWeek(-1)} />
        <Action label="Next week" disabled={offset === 0} onPress={() => changeWeek(1)} />
      </View>
      {failed ? <Action label="Try again" onPress={() => { setFailed(false); setAttempt((value) => value + 1); }} />
        : recap === null ? <Text style={styles.small}>Opening the recap…</Text> : (
          <>
            <Text style={styles.small}>{dateFormat.format(recap.monday)} – {dateFormat.format(recap.sunday)}</Text>
            <Text style={styles.total}>{amount(recap.spent)} spent</Text>
            {recap.byCategory.map((category) => (
              <View key={category.kind} style={styles.group}>
                <Stat label={categoryName(category.kind, category.categoryName)} value={amount(category.cents)} />
                <View style={styles.track}>
                  <View style={[styles.bar, { width: `${100 * category.cents / recap.spent}%` }]} />
                </View>
              </View>
            ))}
            <View style={styles.summary}>
              <Stat label="Fare planned" value={amount(recap.planned)} />
              <Stat label="Fare paid" value={amount(recap.actualFare)} />
              <Stat label="Carried into allowances" value={amount(recap.carried)} />
              <Stat label="No-spend check-ins" value={String(recap.checkIns)} />
              <Text style={styles.small}>The fare plan uses your current school schedule and saved exceptions.</Text>
            </View>
          </>
        )}
    </ToolDialog>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  total: { fontSize: 27, color: colors.ink, fontWeight: '700' },
  small: { color: colors.muted, fontSize: 13 },
  stat: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  label: { fontSize: 14, color: colors.ink, flexShrink: 1 },
  value: { fontSize: 14, color: colors.ink, fontWeight: '700' },
  group: { gap: 5 },
  track: { height: 4, borderRadius: 2, backgroundColor: '#E7EEE3' },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.green },
  summary: { gap: 9, marginTop: 8 },
});
