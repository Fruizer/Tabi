import { themedStyles, ThemedTextInput } from './theme';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  allowanceBalance, readAllowanceHistory, readExpenseHistory, readPeriodActivity,
  type Activity, type AllowancePeriod, type Expense,
} from './ledger';
import { activityLabel, amount, parseAmount } from './presentation';
import { ActivityRow, PageHeading } from './TabiUI';
import type { Category, ExpenseKind } from './categories';
import { localDateKey } from './schoolWeek';
import { Action, DateField, ToolDialog } from './PlannerTools';
import { pocketLabels } from './planning';

const periodDate = new Intl.DateTimeFormat('en-PH', {
  month: 'short', day: 'numeric', year: 'numeric',
});

function periodLabel(period: AllowancePeriod) {
  const start = periodDate.format(period.startedAt);
  if (period.closedAt === null) return `Since ${start}`;
  const end = periodDate.format(period.closedAt);
  return start === end ? start : `${start} – ${end}`;
}

function searchText(text: string) {
  return text.toLocaleLowerCase('en-PH').normalize('NFD').replace(/\p{M}/gu, '');
}

type Props = {
  periodId: number | null;
  onSelectPeriod: (id: number | null) => void;
  onEditExpense: (expense: Expense) => void;
  revision: number;
  categories: Category[];
  onRecap: () => void;
};

export function AllowanceHistory({ periodId, onSelectPeriod, onEditExpense, revision, categories, onRecap }: Props) {
  const { colors, styles } = useStyles();
  const [periods, setPeriods] = useState<AllowancePeriod[] | null>(null);
  const [entries, setEntries] = useState<Activity[] | null>(null);
  const [search, setSearch] = useState('');
  const [expenseHistory, setExpenseHistory] = useState<Awaited<ReturnType<typeof readExpenseHistory>> | null>(null);
  const [failed, setFailed] = useState(false);
  const [request, setRequest] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [category, setCategory] = useState<ExpenseKind | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [through, setThrough] = useState<string | null>(null);
  const selected = periods?.find((period) => period.id === periodId);
  const filtered = entries?.filter((entry) => {
    const day = localDateKey(new Date(entry.loggedAt));
    return (category === null || category === entry.kind) && (!from || day >= from) && (!through || day <= through);
  });
  const filterCount = Number(category !== null) + Number(from !== null) + Number(through !== null);
  const searching = periodId === null && search.trim() !== '';
  const matches = useMemo(() => {
    if (!searching || expenseHistory === null) return null;
    const terms = searchText(search.trim()).split(/\s+/).map((word) => ({
      word,
      cents: parseAmount(word.replace(/^₱/, '').replace(/,(?=\d{3}(?:\D|$))/g, '')),
    }));
    return expenseHistory.filter((entry) => {
      const text = searchText(`${activityLabel(entry)} ${pocketLabels[entry.pocket]}`);
      return terms.every(({ word, cents }) => cents === entry.cents || text.includes(word));
    });
  }, [expenseHistory, search, searching]);
  const labels = useMemo(() => new Map(periods?.map((period) => [
    period.id, period.closedAt === null ? `Current allowance · ${periodLabel(period)}` : periodLabel(period),
  ])), [periods]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [history, activity, expenses] = await Promise.all([
          readAllowanceHistory(),
          periodId === null ? null : readPeriodActivity(periodId),
          searching ? readExpenseHistory() : null,
        ]);
        if (!active) return;
        setPeriods(history);
        setEntries(activity);
        setExpenseHistory(expenses);
        setFailed(false);
      } catch (error) {
        console.warn('Tabi could not read allowance history.', error);
        if (active) setFailed(true);
      }
    }
    void load();
    return () => { active = false; };
  }, [request, revision, periodId, searching]);

  function openPeriod(period: AllowancePeriod) {
    setFailed(false);
    setEntries(null);
    clearFilters();
    onSelectPeriod(period.id);
  }

  function clearFilters() {
    setCategory(null);
    setFrom(null);
    setThrough(null);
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
              <Ionicons name="chevron-back" color={colors.accent} size={18} importantForAccessibility="no" />
              <Text style={styles.controlLabel}>History</Text>
            </Pressable>
        )}
        <PageHeading title={periodId === null ? 'History' : 'Allowance details'} />
        <Pressable accessibilityRole="button" style={styles.back}
          onPress={periodId === null ? onRecap : () => setShowFilters(true)}>
          <Ionicons name={periodId === null ? 'bar-chart-outline' : 'filter-outline'} color={colors.accent} size={18}
            importantForAccessibility="no" />
          <Text style={styles.controlLabel}>
            {periodId === null ? 'Weekly recap' : `Filter activity${filterCount ? ` (${filterCount})` : ''}`}
          </Text>
        </Pressable>
        {periodId === null && (
          <View style={styles.search}>
            <Ionicons name="search-outline" color={colors.muted} size={19} importantForAccessibility="no" />
            <ThemedTextInput accessibilityLabel="Search expenses" placeholder="Search expenses" value={search}
              onChangeText={setSearch} autoCapitalize="none" autoCorrect={false} maxLength={80}
              returnKeyType="search" style={styles.searchInput} />
            {search !== '' && (
              <Pressable accessibilityRole="button" accessibilityLabel="Clear search"
                onPress={() => setSearch('')} style={styles.clearSearch}>
                <Ionicons name="close-circle" color={colors.accent} size={20} importantForAccessibility="no" />
              </Pressable>
            )}
          </View>
        )}
      </View>
      {periodId !== null ? (
            failed || entries === null || !selected ? unavailable : (
              <FlatList
                contentContainerStyle={styles.list}
                data={filtered}
                keyExtractor={(entry) => `${entry.kind}-${entry.id}`}
                ListHeaderComponent={<PeriodSummary period={selected} />}
                ListEmptyComponent={<Text style={styles.stateText}>
                  {filterCount ? 'No entries match these filters.' : 'No activity recorded.'}
                </Text>}
                renderItem={({ item }) => (
                  <View style={styles.activityRow}>
                    <ActivityRow entry={item} onEdit={onEditExpense} />
                  </View>
                )}
              />
            )
          ) : searching ? (
            failed || matches === null ? unavailable : (
              <FlatList
                contentContainerStyle={styles.list}
                keyboardShouldPersistTaps="handled"
                data={matches}
                keyExtractor={(entry) => `${entry.kind}-${entry.id}`}
                ListHeaderComponent={<Text accessibilityLiveRegion="polite" style={styles.searchScope}>
                  {matches.length} {matches.length === 1 ? 'match' : 'matches'} across all allowances
                </Text>}
                ListEmptyComponent={<Text style={styles.stateText}>Try a category, Cash or GCash, or an amount.</Text>}
                renderItem={({ item }) => (
                  <View style={styles.activityRow}>
                    <ActivityRow entry={item} context={labels.get(item.periodId)} onEdit={(expense) => {
                      Keyboard.dismiss();
                      onEditExpense(expense);
                    }} />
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
                    <Ionicons name="chevron-forward" color={colors.muted} size={16} importantForAccessibility="no" />
                  </Pressable>
                )}
              />
            )
      )}
      {showFilters && (
        <ToolDialog title="Filter activity" onClose={() => setShowFilters(false)}>
          <DateField label="From" value={from} onChange={setFrom} maximum={through ? new Date(`${through}T23:59:59`) : undefined} />
          <DateField label="Through" value={through} onChange={setThrough} minimum={from ? new Date(`${from}T00:00:00`) : undefined} />
          <Action label={category === null ? '✓ All categories' : 'All categories'} onPress={() => setCategory(null)} />
          {categories.map(({ kind, name }) => (
            <Action key={kind} label={category === kind ? `✓ ${name}` : name} onPress={() => setCategory(kind)} />
          ))}
          <Action label="Clear filters" disabled={!filterCount} onPress={clearFilters} />
        </ToolDialog>
      )}
    </View>
  );
}

function PeriodSummary({ period }: { period: AllowancePeriod }) {
  const { styles } = useStyles();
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

const useStyles = themedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { width: '100%', maxWidth: 540, alignSelf: 'center', paddingHorizontal: 22,
    paddingTop: 21, paddingBottom: 14 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44, gap: 4 },
  control: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 12 },
  controlLabel: { color: colors.accent, fontSize: 15, fontWeight: '700' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingLeft: 12,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.outline, borderRadius: 12 },
  searchInput: { flex: 1, minHeight: 46, color: colors.text, fontSize: 16, paddingVertical: 8, paddingRight: 8 },
  clearSearch: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  searchScope: { color: colors.muted, fontSize: 14, fontWeight: '600', marginBottom: 4 },
  list: { width: '100%', maxWidth: 540, alignSelf: 'center', paddingHorizontal: 22, paddingBottom: 24, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 16,
    paddingHorizontal: 14, paddingVertical: 13, gap: 8,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  rowText: { flex: 1, gap: 4 },
  rowTitle: { color: colors.text, fontSize: 15, fontWeight: '600' },
  secondary: { color: colors.muted, fontSize: 14 },
  value: { color: colors.text, fontSize: 15, fontWeight: '700', flexShrink: 1, textAlign: 'right',
    fontVariant: ['tabular-nums'] },
  activityRow: { backgroundColor: colors.surface, borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  pressed: { opacity: 0.75 },
  summary: { gap: 10, paddingVertical: 8 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  activityTitle: { color: colors.text, fontSize: 20, fontWeight: '700', marginTop: 10 },
  state: { alignItems: 'center', marginTop: 22 },
  stateText: { color: colors.muted, textAlign: 'center', padding: 14 },
}));
