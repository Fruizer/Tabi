import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import Animated, {
  FadeIn, FadeInLeft, FadeInRight, ReduceMotion, useAnimatedStyle, useReducedMotion,
  useSharedValue, withTiming,
} from 'react-native-reanimated';
import { categoryName } from './categories';
import { readWeeklyRecap } from './ledger';
import { easeOut, feedback, TapScale } from './motion';
import { dateFromKey, shiftDate } from './planning';
import { amount, colors } from './presentation';
import { localDateKey, schoolDayIndex } from './schoolWeek';
import { line, tint } from './TabiUI';

const { ink, green, muted, white, paper, lime } = colors;
const dateFormat = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' });
type Recap = Awaited<ReturnType<typeof readWeeklyRecap>>;
type Report = { key: string; recap: Recap; direction: number };

const fade = FadeIn.duration(160).easing(easeOut);
const fromPast = FadeInLeft.withInitialValues({ transform: [{ translateX: -12 }] }).duration(210).easing(easeOut);
const fromFuture = FadeInRight.withInitialValues({ transform: [{ translateX: 12 }] }).duration(210).easing(easeOut);

export function WeeklyRecap({ date, onClose }: { date: Date; onClose: () => void }) {
  const [offset, setOffset] = useState(0);
  const [visible, setVisible] = useState<Report | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const cache = useRef(new Map<string, Recap>());
  const reduce = useReducedMotion();
  const monday = shiftDate(date, offset * 7 - schoolDayIndex(date));
  const sunday = shiftDate(monday, 6);
  const weekKey = localDateKey(monday);
  const failed = failedKey === weekKey;
  const stale = visible?.key !== weekKey;

  useEffect(() => {
    let active = true;
    function show(recap: Recap) {
      if (!active) return;
      setFailedKey(null);
      setVisible((previous) => previous?.key === weekKey ? previous : {
        key: weekKey, recap, direction: previous ? weekKey.localeCompare(previous.key) : 0,
      });
    }

    const cached = cache.current.get(weekKey);
    if (cached) {
      show(cached);
    } else {
      void readWeeklyRecap(dateFromKey(weekKey)).then((recap) => {
        if (!active) return;
        cache.current.set(weekKey, recap);
        show(recap);
      }).catch(() => { if (active) setFailedKey(weekKey); });
    }
    return () => { active = false; };
  }, [attempt, weekKey]);

  function changeWeek(direction: number) {
    if (direction > 0 && offset === 0) return;
    feedback('select');
    setFailedKey(null);
    setOffset((current) => Math.min(0, current + direction));
  }

  return (
    <Modal animationType="fade" onRequestClose={onClose} navigationBarTranslucent statusBarTranslucent>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Text accessibilityRole="header" style={styles.title}>Weekly recap</Text>
              <TapScale accessibilityRole="button" onPress={onClose} surface={styles.done}>
                <Text style={styles.doneLabel}>Done</Text>
              </TapScale>
            </View>
            <View style={styles.navigator}>
              <TapScale accessibilityRole="button" accessibilityLabel="Previous week"
                onPress={() => changeWeek(-1)} surface={styles.arrow}>
                <Ionicons name="chevron-back" size={20} color={green} importantForAccessibility="no" />
              </TapScale>
              <View style={styles.range}>
                <Text style={styles.weekLabel} accessibilityLiveRegion="polite">
                  {offset === 0 ? 'This week' : offset === -1 ? 'Last week' : `Week of ${dateFormat.format(monday)}`}
                </Text>
                <Text style={styles.small}>{dateFormat.format(monday)} – {dateFormat.format(sunday)}</Text>
              </View>
              <TapScale accessibilityRole="button" accessibilityLabel="Next week"
                accessibilityState={{ disabled: offset === 0 }} disabled={offset === 0}
                onPress={() => changeWeek(1)} surface={styles.arrow}>
                <Ionicons name="chevron-forward" size={20} color={green} importantForAccessibility="no" />
              </TapScale>
            </View>
          </View>

          <View style={styles.body}>
            {visible && (
              <ScrollView key={visible.key} style={styles.scroller} contentContainerStyle={styles.content}
                importantForAccessibility={stale ? 'no-hide-descendants' : 'auto'}
                pointerEvents={stale ? 'none' : 'auto'}>
                <Animated.View style={[styles.report, stale && styles.dimmed]}
                  entering={reduce || visible.direction === 0 ? fade : visible.direction < 0 ? fromPast : fromFuture}>
                  <RecapDetails recap={visible.recap} />
                </Animated.View>
              </ScrollView>
            )}
            {stale && (
              <View style={styles.loading} pointerEvents={failed ? 'auto' : 'none'}>
                {failed ? (
                  <TapScale accessibilityRole="button" surface={styles.retry} onPress={() => {
                    setFailedKey(null);
                    setAttempt((value) => value + 1);
                  }}>
                    <Text style={styles.doneLabel}>Couldn’t load this week · Try again</Text>
                  </TapScale>
                ) : <ActivityIndicator accessibilityLabel="Loading weekly recap" color={green} />}
              </View>
            )}
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function RecapDetails({ recap }: { recap: Recap }) {
  return (
    <>
      <View style={styles.hero}>
        <Text style={styles.heroLabel}>Total spent</Text>
        <Text style={styles.total}>{amount(recap.spent)}</Text>
        <Text style={styles.heroNote}>Across {recap.byCategory.length} {recap.byCategory.length === 1 ? 'category' : 'categories'}</Text>
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Where it went</Text>
        {recap.byCategory.length === 0 ? (
          <View style={styles.card}><Text style={styles.small}>No expenses logged this week.</Text></View>
        ) : (
          <View style={styles.card}>
            {recap.byCategory.map((category) => (
              <View key={category.kind} style={styles.category}>
                <Stat label={categoryName(category.kind, category.categoryName)} value={amount(category.cents)} />
                <CategoryBar fraction={recap.spent > 0 ? category.cents / recap.spent : 0} />
              </View>
            ))}
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Pamasahe</Text>
        <View style={styles.card}>
          <Stat label="Planned for fare" value={amount(recap.planned)} />
          <Stat label="Paid for rides" value={amount(recap.actualFare)} />
          <Text style={styles.small}>Based on your school schedule and saved exceptions.</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Stat label="Carried into allowances" value={amount(recap.carried)} />
        <Stat label="No-spend days" value={String(recap.checkIns)} />
      </View>
    </>
  );
}

function CategoryBar({ fraction }: { fraction: number }) {
  const fill = useSharedValue(0);

  useEffect(() => {
    fill.set(withTiming(fraction, { duration: 230, easing: easeOut, reduceMotion: ReduceMotion.System }));
  }, [fill, fraction]);

  const animated = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.get() }] }));
  return (
    <View style={styles.track} importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.bar, animated]} />
    </View>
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
  screen: { flex: 1, backgroundColor: paper },
  header: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 12, gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { color: ink, fontSize: 27, letterSpacing: -0.65, fontWeight: '700', flexShrink: 1 },
  done: { minHeight: 48, paddingHorizontal: 13, justifyContent: 'center' },
  doneLabel: { color: green, fontSize: 15, fontWeight: '700' },
  navigator: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth, borderColor: line, borderRadius: 19,
    backgroundColor: white, padding: 5, gap: 8 },
  arrow: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14,
    backgroundColor: tint },
  range: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 5 },
  weekLabel: { color: ink, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  body: { flex: 1 },
  scroller: { flex: 1 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 22,
    paddingTop: 16, paddingBottom: 26 },
  report: { gap: 16 },
  dimmed: { opacity: 0.32 },
  loading: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    alignItems: 'center', justifyContent: 'center' },
  retry: { borderRadius: 14, backgroundColor: white, padding: 14 },
  hero: { borderRadius: 23, backgroundColor: green, padding: 19, gap: 4 },
  heroLabel: { color: '#DFECDC', fontSize: 14, fontWeight: '600' },
  total: { color: white, fontSize: 43, letterSpacing: -1.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  heroNote: { color: lime, fontSize: 13 },
  section: { gap: 8 },
  sectionTitle: { color: ink, fontSize: 20, fontWeight: '700' },
  card: { backgroundColor: white, borderWidth: StyleSheet.hairlineWidth, borderColor: line,
    padding: 14, borderRadius: 17, gap: 12 },
  category: { gap: 6 },
  stat: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  label: { fontSize: 14, color: ink, flexShrink: 1 },
  value: { fontSize: 14, color: ink, fontWeight: '700', fontVariant: ['tabular-nums'] },
  small: { color: muted, fontSize: 13, lineHeight: 18 },
  track: { height: 6, borderRadius: 3, backgroundColor: tint, overflow: 'hidden' },
  bar: { height: '100%', width: '100%', borderRadius: 3, backgroundColor: green, transformOrigin: 'left center' },
});
