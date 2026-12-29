import { themedStyles } from './theme';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import Animated, { FadeInLeft, FadeInRight, ReduceMotion } from 'react-native-reanimated';
import { categoryName } from './categories';
import { readWeeklyRecap } from './ledger';
import { easeOut, feedback, PressFeedback } from './motion';
import { dateFromKey, shiftDate } from './planning';
import { amount } from './presentation';
import { localDateKey, schoolDayIndex } from './schoolWeek';
import { SwipeArea } from './SwipeArea';

const dateFormat = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' });
type Recap = Awaited<ReturnType<typeof readWeeklyRecap>>;
const fromOlder = FadeInLeft.withInitialValues({ opacity: 0.85, transform: [{ translateX: -8 }] })
  .duration(145).easing(easeOut).reduceMotion(ReduceMotion.System);
const fromNewer = FadeInRight.withInitialValues({ opacity: 0.85, transform: [{ translateX: 8 }] })
  .duration(145).easing(easeOut).reduceMotion(ReduceMotion.System);

export function WeeklyRecap({ date, onClose }: { date: Date; onClose: () => void }) {
  const { colors, mode, styles } = useStyles();
  const [offset, setOffset] = useState(0);
  const [direction, setDirection] = useState<-1 | 0 | 1>(0);
  const [reports, setReports] = useState<Record<string, Recap>>({});
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const monday = shiftDate(date, offset * 7 - schoolDayIndex(date));
  const sunday = shiftDate(monday, 6);
  const weekKey = localDateKey(monday);
  const failed = failedKey === weekKey;
  const recap = reports[weekKey];

  useEffect(() => {
    if (recap) return;
    let active = true;
    void readWeeklyRecap(dateFromKey(weekKey)).then((report) => {
      if (!active) return;
      setFailedKey(null);
      setReports((current) => ({ ...current, [weekKey]: report }));
    }).catch(() => { if (active) setFailedKey(weekKey); });
    return () => { active = false; };
  }, [attempt, recap, weekKey]);

  const changeWeek = useCallback((step: -1 | 1) => {
    if (step > 0 && offset === 0) return;
    feedback('select');
    setFailedKey(null);
    setDirection(step);
    setOffset((current) => Math.min(0, current + step));
  }, [offset]);

  return (
    <Modal onRequestClose={onClose} navigationBarTranslucent statusBarTranslucent>
      <GestureHandlerRootView>
        <SafeAreaProvider>
          <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
          <SafeAreaView style={styles.screen}>
            <SwipeArea next={offset < 0} onSwipe={changeWeek}>
              <View style={styles.header}>
                <View style={styles.titleRow}>
                  <Text accessibilityRole="header" style={styles.title}>Weekly recap</Text>
                  <PressFeedback accessibilityRole="button" onPress={onClose} surface={styles.done}>
                    <Text style={styles.doneLabel}>Done</Text>
                  </PressFeedback>
                </View>
                <View style={styles.navigator}>
                  <PressFeedback accessibilityRole="button" accessibilityLabel="Previous week"
                    onPress={() => changeWeek(-1)} surface={styles.arrow}>
                    <Ionicons name="chevron-back" size={20} color={colors.accent} importantForAccessibility="no" />
                  </PressFeedback>
                  <View style={styles.range}>
                    <Text style={styles.weekLabel} accessibilityLiveRegion="polite">
                      {offset === 0 ? 'This week' : offset === -1 ? 'Last week' : `Week of ${dateFormat.format(monday)}`}
                    </Text>
                    <Text style={styles.small}>{dateFormat.format(monday)} – {dateFormat.format(sunday)}</Text>
                  </View>
                  <PressFeedback accessibilityRole="button" accessibilityLabel="Next week"
                    accessibilityState={{ disabled: offset === 0 }} disabled={offset === 0}
                    onPress={() => changeWeek(1)} surface={styles.arrow}>
                    <Ionicons name="chevron-forward" size={20} color={colors.accent} importantForAccessibility="no" />
                  </PressFeedback>
                </View>
              </View>

              <View style={styles.body}>
                {recap ? (
                  <ScrollView key={weekKey} style={styles.scroller} contentContainerStyle={styles.content}>
                    <Animated.View style={styles.report}
                      entering={direction === 0 ? undefined : direction < 0 ? fromOlder : fromNewer}>
                      <RecapDetails recap={recap} />
                    </Animated.View>
                  </ScrollView>
                ) : (
                  <View style={styles.loading}>
                    {failed ? (
                      <PressFeedback accessibilityRole="button" surface={styles.retry} onPress={() => {
                        setFailedKey(null);
                        setAttempt((value) => value + 1);
                      }}>
                        <Text style={styles.doneLabel}>Couldn’t load this week · Try again</Text>
                      </PressFeedback>
                    ) : <ActivityIndicator accessibilityLabel="Loading weekly recap" color={colors.accent} />}
                  </View>
                )}
              </View>
            </SwipeArea>
          </SafeAreaView>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </Modal>
  );
}

function RecapDetails({ recap }: { recap: Recap }) {
  const { styles } = useStyles();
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
  const { styles } = useStyles();
  return (
    <View style={styles.track} importantForAccessibility="no-hide-descendants">
      <View style={[styles.bar, { width: `${fraction * 100}%` }]} />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const { styles } = useStyles();
  return (
    <View style={styles.stat}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const useStyles = themedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 12, gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { color: colors.text, fontSize: 27, letterSpacing: -0.65, fontWeight: '700', flexShrink: 1 },
  done: { minHeight: 48, paddingHorizontal: 13, justifyContent: 'center' },
  doneLabel: { color: colors.accent, fontSize: 15, fontWeight: '700' },
  navigator: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, borderRadius: 19,
    backgroundColor: colors.surface, padding: 5, gap: 8 },
  arrow: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14,
    backgroundColor: colors.tint },
  range: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 5 },
  weekLabel: { color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  body: { flex: 1 },
  scroller: { flex: 1 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 22,
    paddingTop: 16, paddingBottom: 26 },
  report: { gap: 16 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  retry: { borderRadius: 14, backgroundColor: colors.surface, padding: 14 },
  hero: { borderRadius: 23, backgroundColor: colors.hero, padding: 19, gap: 4 },
  heroLabel: { color: colors.heroMuted, fontSize: 14, fontWeight: '600' },
  total: { color: colors.onHero, fontSize: 43, letterSpacing: -1.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  heroNote: { color: colors.heroAccent, fontSize: 13 },
  section: { gap: 8 },
  sectionTitle: { color: colors.text, fontSize: 20, fontWeight: '700' },
  card: { backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
    padding: 14, borderRadius: 17, gap: 12 },
  category: { gap: 6 },
  stat: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  label: { fontSize: 14, color: colors.text, flexShrink: 1 },
  value: { fontSize: 14, color: colors.text, fontWeight: '700', fontVariant: ['tabular-nums'] },
  small: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.tint, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 3, backgroundColor: colors.accent },
}));
