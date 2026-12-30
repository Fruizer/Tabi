import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo, AppState, BackHandler, I18nManager, Modal, Platform, Pressable,
  Switch, Text, View, type ViewProps,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import Animated, { useEvent, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import PagerView, { type PagerViewOnPageScrollEvent } from 'react-native-pager-view';
import {
  addBaon, allowanceBalance, logExpense, readToday, recordBalanceCorrection, setAllowance,
  setCampusOverride, setFareSchedule, setNoSpend, setQuickAdd, startNewAllowance, undoExpense,
  type Expense, type QuickAddAmounts, type Today,
} from './src/ledger';
import { builtInCategories, categoryName, expenseShortcuts, type ExpenseKind } from './src/categories';
import { AllowanceHistory } from './src/AllowanceHistory';
import { ActivityNotice, type Notice } from './src/ActivityNotice';
import { BalanceBreakdown } from './src/BalanceBreakdown';
import { DialogBody } from './src/DialogBody';
import { ExpenseEditor } from './src/ExpenseEditor';
import { PlanView } from './src/PlanView';
import { SettingsView } from './src/SettingsView';
import { useSetupProgress } from './src/setupProgress';
import { PocketPicker, TabBar, tabOrder, type Tab } from './src/TabiUI';
import { SwipeArea } from './src/SwipeArea';
import { TodayView } from './src/TodayView';
import { TabiTour } from './src/TabiTour';
import { fareReserve, localDateKey, previewPurchase, schoolDayIndex, schoolDays,
  type CampusOverride, type FareSchedule } from './src/schoolWeek';
import { amount, parseAmount } from './src/presentation';
import { PlannerTools, type PlannerTool } from './src/PlannerTools';
import { pocketLabels, type Pocket } from './src/planning';
import { WeeklyRecap } from './src/WeeklyRecap';
import { dialogDuration, easeOut, feedback, PressFeedback } from './src/motion';
import { ThemeProvider, ThemedTextInput as TextInput, themedStyles, useTheme } from './src/theme';

const dayFormat = new Intl.DateTimeFormat('en-PH', {
  weekday: 'long', month: 'long', day: 'numeric',
});
type Form = 'expense' | 'allowance' | 'schedule' | 'quickAdd' | 'newAllowance' | 'topUp'
  | 'preview' | 'balanceCheck' | 'noCampus';

const AnimatedPager = Animated.createAnimatedComponent(PagerView);

export default function App() {
  return <ThemeProvider><TabiShell /></ThemeProvider>;
}

function TabiShell() {
  const { colors, mode } = useTheme();
  const iconStyle = mode === 'dark' ? 'light' : 'dark';
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaProvider style={{ backgroundColor: colors.background }}>
        <StatusBar style={iconStyle} />
        {Platform.OS === 'android' && <NavigationBar style={iconStyle} />}
        <Tabi />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function pageAccessibility(active: boolean): Pick<ViewProps,
  'accessibilityElementsHidden' | 'importantForAccessibility' | 'pointerEvents'> {
  return {
    accessibilityElementsHidden: !active,
    importantForAccessibility: active ? 'auto' : 'no-hide-descendants',
    pointerEvents: active ? 'auto' : 'none',
  };
}

function Tabi() {
  const { colors, styles } = useStyles();
  const [today, setToday] = useState<Today | null>(null);
  const [date, setDate] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const setup = useSetupProgress(today, loading);
  const [form, setForm] = useState<Form | null>(null);
  const [draft, setDraft] = useState('');
  const [expenseKind, setExpenseKind] = useState<ExpenseKind | null>(null);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [pocket, setPocket] = useState<Pocket>('cash');
  const [plannerTool, setPlannerTool] = useState<PlannerTool | null>(null);
  const [recapOpen, setRecapOpen] = useState(false);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const [expenseAmountEdited, setExpenseAmountEdited] = useState(false);
  const [carryBalance, setCarryBalance] = useState(false);
  const [tab, setTab] = useState<Tab>('today');
  const [historyPeriod, setHistoryPeriod] = useState<number | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [quickDraft, setQuickDraft] = useState<Partial<Record<ExpenseKind, string>>>({});
  const [quickNotice, setQuickNotice] = useState<Notice | null>(null);
  const [onsiteDays, setOnsiteDays] = useState<number[]>([]);
  const [dayFareDraft, setDayFareDraft] = useState<Partial<Record<number, string>>>({});
  const [showDayFares, setShowDayFares] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingNow = useRef(false);
  const latestRead = useRef(0);
  const amountInput = useRef<ComponentRef<typeof TextInput>>(null);
  const focusTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pager = useRef<PagerView>(null);
  const requestedTab = useRef<Tab | null>(null);
  const reducedMotion = useReducedMotion();
  const highlightPosition = useSharedValue(0);
  const followPager = useSharedValue(true);
  const trackPage = useEvent<PagerViewOnPageScrollEvent>(({ position, offset }) => {
    'worklet';
    if (followPager.get()) {
      highlightPosition.set(Math.max(0, Math.min(tabOrder.length - 1, position + offset)));
    }
  }, ['onPageScroll']);

  const goToTab = useCallback((next: Tab, animated = false) => {
    if (!pager.current) return;
    const position = tabOrder.indexOf(next);
    requestedTab.current = next;
    followPager.set(false);
    setTab(next);
    if (animated && !reducedMotion) {
      highlightPosition.set(withTiming(position, { duration: 145, easing: easeOut }));
      pager.current.setPage(position);
    } else {
      highlightPosition.set(position);
      pager.current.setPageWithoutAnimation(position);
    }
  }, [followPager, highlightPosition, reducedMotion]);

  useEffect(() => () => clearTimeout(focusTimer.current), [form]);

  const dateKey = localDateKey(date);
  const refresh = useCallback(async () => {
    const read = ++latestRead.current;
    setLoading(true);
    try {
      const result = await readToday(localDateKey(new Date()));
      if (read === latestRead.current) setToday(result);
    } catch (error) {
      console.warn('Tabi could not open the ledger.', error);
      if (read === latestRead.current) setToday(null);
    } finally {
      if (read === latestRead.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [dateKey, refresh]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setDate(new Date());
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    const timer = setTimeout(() => setDate(new Date()), Math.max(0, midnight.getTime() - Date.now()));
    return () => clearTimeout(timer);
  }, [date]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tab === 'history' && historyPeriod !== null) {
        setHistoryPeriod(null);
        return true;
      }
      if (tab !== 'today') {
        goToTab('today');
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [tab, historyPeriod, goToTab]);

  useEffect(() => {
    if (!quickNotice || saving) return;

    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = Platform.OS === 'android'
      ? AccessibilityInfo.getRecommendedTimeoutMillis(10000).catch(() => 10000)
      : Promise.resolve(10000);
    void timeout.then((duration) => {
      if (active) timer = setTimeout(() => setQuickNotice(null), duration);
    });
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [quickNotice, saving]);

  const period = today?.period ?? null;
  const startingAllowance = period ? period.startingCents + period.carriedCents : null;
  const balance = period ? allowanceBalance(period) : null;
  const canCarry = Math.max(0, balance ?? 0);
  const fareSchedule = today?.fareSchedule ?? null;
  const farePaidToday = today?.dateKey === dateKey ? today.farePaidToday : 0;
  const campusOverride = today?.dateKey === dateKey ? today.campusOverride : null;
  const campusAction = campusOverride ? 'Change today’s school plan'
    : fareSchedule?.onsiteDays.includes(schoolDayIndex(date)) ? 'No campus today' : null;
  const { reserved, reservedToday } = fareReserve(date, fareSchedule, farePaidToday, today?.schoolExceptions ?? []);
  const otherReserved = today?.setAsides.reduce((total, entry) => total + entry.cents, 0) ?? 0;
  const freeToSpend = balance === null ? null : balance - reserved - otherReserved;
  const categories = today?.categories ?? builtInCategories;
  const inputCents = parseAmount(draft);
  const purchase = form === 'preview' && balance !== null && inputCents !== null
    ? previewPurchase(balance, reserved, inputCents, otherReserved) : null;
  const difference = form === 'balanceCheck' && balance !== null && inputCents !== null
    ? inputCents - balance : null;
  const allowanceAction = startingAllowance === null ? 'Set allowance' : 'Edit allowance';
  const formTitles = {
    allowance: allowanceAction,
    schedule: 'Set school days',
    quickAdd: 'Quick add amounts',
    newAllowance: 'Start new allowance',
    topUp: 'Add baon',
    expense: 'Log an expense',
    preview: 'Kaya pa ba?',
    balanceCheck: 'Balance check',
    noCampus: 'No campus today',
  };
  const amountLabel = form === 'schedule' ? 'Usual fare per school day'
    : form === 'newAllowance' ? 'New baon in pesos'
    : form === 'preview' ? 'Price in pesos'
    : form === 'balanceCheck' ? 'Actual amount you have' : 'Amount in pesos';
  const quickAdd = today?.quickAdd ?? {};
  const shortcuts = expenseShortcuts(categories, today?.frequentExpenseKinds ?? [], quickAdd);
  const selectedCategory = categories.find(({ kind }) => kind === expenseKind);
  const shownCategories = showAllCategories ? categories
    : selectedCategory && !shortcuts.some(({ kind }) => kind === expenseKind)
      ? [...shortcuts.slice(0, 2), selectedCategory] : shortcuts;

  function expenseName(kind: ExpenseKind) {
    return categoryName(kind, categories.find((category) => category.kind === kind)?.name);
  }

  function showAmountForm(nextForm: Form, prefill?: number) {
    setFormError('');
    if (nextForm === 'schedule') {
      setOnsiteDays(fareSchedule?.onsiteDays ?? []);
      setDraft(fareSchedule ? String(fareSchedule.fareCents / 100) : '');
      const fares = Object.entries(fareSchedule?.dayFares ?? {}).flatMap(([day, cents]) =>
        cents === undefined ? [] : [[day, String(cents / 100)]]);
      setDayFareDraft(Object.fromEntries(fares));
      setShowDayFares(fares.length > 0);
    } else if (nextForm === 'quickAdd') {
      setQuickDraft(Object.fromEntries(categories.map(({ kind }) => {
        const cents = quickAdd[kind];
        return [kind, cents == null ? '' : String(cents / 100)];
      })));
    } else {
      setDraft(prefill !== undefined ? String(prefill / 100)
        : nextForm === 'allowance' && period ? String(period.startingCents / 100) : '');
      if (nextForm === 'expense') {
        setExpenseKind(null);
        setShowAllCategories(false);
        setExpenseAmountEdited(prefill !== undefined);
      }
      if (nextForm === 'expense' || nextForm === 'topUp') setPocket('cash');
      if (nextForm === 'newAllowance') setCarryBalance(false);
    }
    setForm(nextForm);
  }

  function selectExpenseKind(kind: ExpenseKind) {
    const cents = quickAdd[kind];
    const nextDraft = expenseAmountEdited ? draft : cents === undefined ? '' : String(cents / 100);
    setExpenseKind(kind);
    setDraft(nextDraft);
    setShowAllCategories(false);
    setFormError('');
    if (!parseAmount(nextDraft)) amountInput.current?.focus();
  }

  function toggleOnsiteDay(index: number) {
    setOnsiteDays((days) => days.includes(index)
      ? days.filter((day) => day !== index)
      : [...days, index]);
    setFormError('');
  }

  async function write(operation: () => Promise<void>, onError: () => void) {
    if (savingNow.current) return;
    savingNow.current = true;
    setSaving(true);
    try {
      await operation();
      await refresh();
    } catch (error) {
      console.warn('Tabi could not update the ledger.', error);
      onError();
    } finally {
      savingNow.current = false;
      setSaving(false);
    }
  }

  async function recordExpense(kind: ExpenseKind, cents: number) {
    const now = new Date();
    const expense = await logExpense(kind, cents, now, pocket);
    setDate(now);
    return expense;
  }

  function saveForm(operation: () => Promise<unknown>, errorMessage = 'Couldn’t save that amount. Try again.') {
    return write(async () => {
      setFormError('');
      await operation();
      setForm(null);
    }, () => setFormError(errorMessage));
  }

  async function save() {
    if (savingNow.current || form === null || form === 'preview' || form === 'noCampus') return;
    if (form === 'quickAdd') {
      const amounts: QuickAddAmounts = {};
      for (const { kind, name } of categories) {
        const value = quickDraft[kind]?.trim();
        if (!value) continue;
        const cents = parseAmount(value);
        if (cents === null || cents === 0) {
          setFormError(`Enter a positive amount for ${name.toLowerCase()}, or leave it blank.`);
          return;
        }
        amounts[kind] = cents;
      }
      await write(async () => {
        setFormError('');
        await setQuickAdd(amounts);
        if (expenseKind !== null && !expenseAmountEdited) {
          const cents = amounts[expenseKind];
          setDraft(cents === undefined ? '' : String(cents / 100));
        }
        setForm('expense');
      }, () => setFormError('Couldn’t save your usual amounts. Try again.'));
      return;
    }

    if (form === 'expense' && expenseKind === null) {
      setFormError('Choose a category.');
      return;
    }
    const needsPositive = form === 'expense' || form === 'topUp';
    const cents = form === 'schedule' && onsiteDays.length === 0 && draft.trim() === ''
      ? 0 : inputCents;
    if (cents === null || (needsPositive && cents === 0)) {
      setFormError(needsPositive
        ? 'Enter an amount above ₱0 with up to two decimal places.'
        : 'Enter a peso amount with up to two decimal places.');
      return;
    }

    if (form === 'allowance') {
      await saveForm(() => setAllowance(cents));
    } else if (form === 'newAllowance') {
      await saveForm(async () => {
        await startNewAllowance(cents, carryBalance);
        feedback('confirm');
        setQuickNotice({ message: 'New allowance started' });
      }, 'Couldn’t start a new allowance. Try again.');
    } else if (form === 'topUp') {
      await saveForm(async () => {
        await addBaon(cents, pocket);
        feedback('confirm');
        setQuickNotice({ message: `${amount(cents)} added to ${pocketLabels[pocket]}` });
      });
    } else if (form === 'schedule') {
      const dayFares: FareSchedule['dayFares'] = {};
      for (const day of onsiteDays) {
        const value = dayFareDraft[day]?.trim();
        if (!value) continue;
        const fare = parseAmount(value);
        if (fare === null) {
          setFormError(`Enter a valid fare for ${schoolDays[day]}, or leave it blank.`);
          return;
        }
        dayFares[day] = fare;
      }
      await saveForm(() => setFareSchedule({ fareCents: cents, onsiteDays, dayFares }));
    } else if (form === 'balanceCheck' && period && difference !== null && difference !== 0) {
      await saveForm(async () => {
        const adjusted = await recordBalanceCorrection(period.id, cents);
        setQuickNotice({ message: adjusted === 0 ? 'Balance already matches' : 'Balance correction saved' });
      }, 'Couldn’t save the balance correction. Try again.');
    } else if (form === 'expense' && expenseKind !== null) {
      await saveForm(async () => {
        const expense = await recordExpense(expenseKind, cents);
        feedback('confirm');
        setQuickNotice({ message: `${expenseName(expenseKind)} logged · ${amount(cents)}`, expense });
      });
    }
  }

  function changeCampus(mode: CampusOverride | null) {
    const now = new Date();
    if (localDateKey(now) !== dateKey || (mode !== null && !fareSchedule?.onsiteDays.includes(schoolDayIndex(now)))) {
      setDate(now);
      setFormError('Your school day changed. Reopen this option to check today’s plan.');
      return;
    }
    return saveForm(() => setCampusOverride(dateKey, mode), 'Couldn’t change today’s school plan. Try again.');
  }

  function undoQuickAdd(expense: Expense) {
    return write(async () => {
      const removed = await undoExpense(expense);
      if (removed) feedback('select');
      setQuickNotice({ message: removed ? `${expenseName(expense.kind)} entry undone` : 'Entry already removed' });
    }, () => setQuickNotice({ message: 'Couldn’t undo that entry. Try again.', expense }));
  }

  function dismiss() {
    if (savingNow.current) return;
    if (form === 'quickAdd') {
      setFormError('');
      setForm('expense');
    } else {
      setForm(null);
    }
  }

  function expenseChanged(expense: Expense) {
    setEditingExpense(null);
    setQuickNotice((notice) => notice?.expense?.id === expense.id && notice.expense.kind === expense.kind
      ? null : notice);
    setHistoryRevision((revision) => revision + 1);
    void refresh();
  }

  const tabPosition = tabOrder.indexOf(tab);
  // Today routes horizontal swipes by their starting point when the carousel is visible.
  const todayHandlesSwipes = tab === 'today' && balance !== null;
  // Keep the native pager out of the Today-to-Plan touch handoff while the slide settles.
  const planHandlesSwipes = tab === 'plan';
  const useTabSwipe = reducedMotion && !todayHandlesSwipes && !planHandlesSwipes;

  function selectTab(next: Tab) {
    if (next === tab) {
      if (next === 'history') setHistoryPeriod(null);
      return;
    }
    feedback('select');
    goToTab(next, true);
  }

  const swipeTab = useCallback((direction: -1 | 1) => {
    const next = tabOrder[tabPosition + (I18nManager.isRTL ? -direction : direction)];
    if (next) goToTab(next, true);
  }, [goToTab, tabPosition]);

  const formActions = (
    <>
      {form === 'expense' && formError !== '' && (
        <Text accessibilityLiveRegion="polite" style={styles.error}>{formError}</Text>
      )}
      <View style={styles.dialogActions}>
        <PressFeedback
          accessibilityRole="button"
          disabled={saving}
          onPress={dismiss}
          surface={styles.secondaryButton}
        >
          <Text style={styles.primaryLabel}>{form === 'preview' ? 'Done' : form === 'quickAdd' ? 'Back' : 'Cancel'}</Text>
        </PressFeedback>
        {form !== 'preview' && (
          <PressFeedback
            accessibilityRole="button"
            disabled={saving || (form === 'expense' && expenseKind === null)
              || (form === 'balanceCheck' && (difference === null || difference === 0))}
            onPress={() => void save()}
            surface={[styles.primary, styles.saveButton]}
          >
            <Text style={styles.saveLabel}>
              {saving ? 'Saving…' : form === 'newAllowance' ? 'Start allowance'
                : form === 'balanceCheck' ? 'Save correction'
                : form === 'expense' ? 'Log expense' : 'Save'}
            </Text>
          </PressFeedback>
        )}
      </View>
    </>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <SwipeArea
          previous={useTabSwipe && (I18nManager.isRTL ? tabPosition < tabOrder.length - 1 : tabPosition > 0)}
          next={useTabSwipe && (I18nManager.isRTL ? tabPosition > 0 : tabPosition < tabOrder.length - 1)}
          onSwipe={swipeTab}
        >
          <AnimatedPager
            ref={pager}
            initialPage={0}
            offscreenPageLimit={tabOrder.length - 1}
            scrollEnabled={!reducedMotion && !todayHandlesSwipes && !planHandlesSwipes}
            overdrag={false}
            style={styles.content}
            onPageScroll={trackPage}
            onPageScrollStateChanged={({ nativeEvent }) => {
              if (nativeEvent.pageScrollState === 'dragging') {
                requestedTab.current = null;
                followPager.set(true);
              }
            }}
            onPageSelected={({ nativeEvent: { position } }) => {
              const next = tabOrder[position];
              const target = requestedTab.current;
              if (!next || (target !== null && next !== target)) return;
              requestedTab.current = null;
              if (target === null) {
                highlightPosition.set(position);
                if (next !== tab) feedback('select');
              }
              setTab(next);
            }}
          >
            <View key="today" collapsable={false} {...pageAccessibility(tab === 'today')}>
              <TodayView
                date={dayFormat.format(date)}
                today={today}
                balance={balance}
                freeToSpend={freeToSpend}
                hasSetAsides={reserved + otherReserved > 0}
                loading={loading}
                saving={saving}
                onLog={() => showAmountForm('expense')}
                onPreview={() => showAmountForm('preview')}
                onBalanceCheck={() => showAmountForm('balanceCheck')}
                onBreakdown={() => setBreakdownOpen(true)}
                onEdit={setEditingExpense}
                onSetup={() => showAmountForm('allowance')}
                setupStep={setup.step}
                onSetupFare={() => showAmountForm('schedule')}
                onSkipSetup={setup.skip}
                onRetry={() => void refresh()}
                onNoSpend={(checked) => void write(() => setNoSpend(new Date(), checked),
                  () => setQuickNotice({ message: 'Couldn’t update today’s check-in.' }))}
                onAddBaon={() => showAmountForm('topUp')}
                onPace={() => setPlannerTool('pace')}
                onPockets={() => setPlannerTool('pockets')}
                onIpon={() => setPlannerTool('ipon')}
                onTabSwipe={todayHandlesSwipes ? swipeTab : undefined}
                onRecap={() => setRecapOpen(true)}
                campusAction={campusAction}
                onCampus={() => showAmountForm('noCampus')}
              />
            </View>
            <View key="plan" collapsable={false} {...pageAccessibility(tab === 'plan')}>
              <SwipeArea onSwipe={swipeTab}>
                <PlanView
                  today={today}
                  balance={balance}
                  reservedToday={reservedToday}
                  date={date}
                  disabled={today === null || loading || saving}
                  onAction={showAmountForm}
                  onTool={setPlannerTool}
                />
              </SwipeArea>
            </View>
            <View key="history" collapsable={false} {...pageAccessibility(tab === 'history')}>
              <AllowanceHistory
                periodId={historyPeriod}
                onSelectPeriod={setHistoryPeriod}
                onEditExpense={setEditingExpense}
                revision={historyRevision}
                categories={categories}
                onRecap={() => setRecapOpen(true)}
              />
            </View>
            <View key="settings" collapsable={false} {...pageAccessibility(tab === 'settings')}>
              <SettingsView onTool={setPlannerTool} onTour={setup.openTour} disabled={today === null || loading || saving} />
            </View>
          </AnimatedPager>
        </SwipeArea>

        {quickNotice && (
          <ActivityNotice
            key={quickNotice.expense
              ? `${quickNotice.expense.kind}-${quickNotice.expense.id}-${quickNotice.expense.loggedAt}`
              : quickNotice.message}
            notice={quickNotice}
            saving={saving}
            onUndo={(expense) => void undoQuickAdd(expense)}
            onDismiss={(notice) => setQuickNotice((current) => current === notice ? null : current)}
          />
        )}
      </View>
      <TabBar selected={tab} position={highlightPosition} onSelect={selectTab} />

      <Modal
        onRequestClose={dismiss}
        onShow={() => {
          if (form !== 'schedule' && form !== 'quickAdd' && form !== 'expense' && form !== 'noCampus') {
            const input = amountInput.current;
            if (reducedMotion) {
              input?.focus();
            } else if (input) {
              clearTimeout(focusTimer.current);
              focusTimer.current = setTimeout(() => {
                if (input === amountInput.current) input.focus();
              }, dialogDuration);
            }
          }
        }}
        transparent
        visible={form !== null}
      >
        <DialogBody bounces={false} layout={styles.modalLayout} card={styles.dialog}
          footer={form === 'expense' ? formActions : undefined}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            {form && formTitles[form]}
          </Text>
          {form === 'noCampus' ? (
            <View style={styles.expenseChoices}>
              <Text style={styles.secondary}>Choose how to handle today’s fare.</Text>
              {([
                { mode: 'release', label: 'Release unused fare' },
                { mode: 'keep', label: 'Keep fare as a buffer' },
                ...(campusOverride ? [{ mode: null, label: 'Restore school day' } as const] : []),
              ] as const).map(({ mode, label }) => (
                <Pressable key={mode ?? 'restore'} accessibilityRole="button" disabled={saving}
                  onPress={() => void changeCampus(mode)}
                  style={({ pressed }) => [styles.expenseChoice, pressed && styles.pressed]}>
                  <Text style={styles.choiceLabel}>{label}</Text>
                </Pressable>
              ))}
              {formError !== '' && <Text accessibilityLiveRegion="polite" style={styles.error}>{formError}</Text>}
              <Pressable accessibilityRole="button" disabled={saving} onPress={dismiss} style={styles.secondaryButton}>
                <Text style={styles.primaryLabel}>{saving ? 'Saving…' : 'Cancel'}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {form === 'expense' && (
                <>
                  <View style={styles.categoryHeader}>
                    <Text style={styles.categoryHeading}>Category</Text>
                    <Pressable accessibilityRole="button" accessibilityState={{ expanded: showAllCategories }}
                      disabled={saving} onPress={() => setShowAllCategories((open) => !open)}
                      style={({ pressed }) => [styles.categoryToggle, pressed && styles.pressed]}>
                      <Text style={styles.usualLabel}>{showAllCategories ? 'Show fewer' : 'All categories'}</Text>
                    </Pressable>
                  </View>
                  <View accessibilityRole="radiogroup" style={styles.categories}>
                    {shownCategories.map(({ kind, name }) => {
                      const selected = expenseKind === kind;
                      const usual = quickAdd[kind];
                      return (
                        <Pressable
                          key={kind}
                          accessibilityRole="radio"
                          accessibilityLabel={usual === undefined ? name
                            : `${name}, usual amount ${amount(usual)}`}
                          accessibilityState={{ checked: selected, disabled: saving }}
                          disabled={saving}
                          onPress={() => selectExpenseKind(kind)}
                          style={({ pressed }) => [styles.category, selected && styles.categorySelected,
                            pressed && styles.pressed]}
                        >
                          <Text style={[styles.categoryLabel, selected && styles.selectedDayLabel]}>{name}</Text>
                          {usual !== undefined && (
                            <Text style={[styles.categoryPrice, selected && styles.selectedDayLabel]}>{amount(usual)}</Text>
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}
              {form === 'allowance' && startingAllowance !== null && (
                <Text style={styles.secondary}>Adjust the baon you started with. Your spending, carryover, and extra baon stay in this period.</Text>
              )}
              {form === 'newAllowance' && (
                <Text style={styles.secondary}>Your current period will close and stay in History.</Text>
              )}
              {form === 'topUp' && (
                <Text style={styles.secondary}>Add extra money to your current allowance.</Text>
              )}
              {(form === 'expense' || form === 'topUp') && (
                <>
                  <Text style={styles.inputLabel}>{form === 'expense' ? 'Paid from' : 'Add to'}</Text>
                  <PocketPicker pocket={pocket} onChange={setPocket} disabled={saving} />
                </>
              )}
              {form === 'expense' && expenseKind === 'pamasahe' && (
                <Text style={styles.secondary}>
                  {reservedToday > 0
                    ? `You have ${amount(reservedToday)} set aside for rides today.`
                    : 'This fare comes out of what’s free to spend.'}
                </Text>
              )}
              {form === 'schedule' && (
                <View style={styles.weekEditor}>
                  <Text style={styles.secondary}>Your school days and fare repeat every week.</Text>
                  <Text style={styles.inputLabel}>Onsite days</Text>
                  <View style={styles.dayGrid}>
                    {schoolDays.map((day, index) => {
                      const selected = onsiteDays.includes(index);
                      return (
                        <Pressable
                          key={day}
                          accessibilityRole="checkbox"
                          accessibilityLabel={day}
                          accessibilityState={{ checked: selected, disabled: saving }}
                          disabled={saving}
                          onPress={() => toggleOnsiteDay(index)}
                          style={({ pressed }) => [
                            styles.day, selected && styles.selectedDay, pressed && styles.pressed,
                          ]}
                        >
                          <Text style={[styles.dayLabel, selected && styles.selectedDayLabel]}>
                            {day.slice(0, 3)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}
              {form === 'quickAdd' ? (
                <>
                  <Text style={styles.secondary}>Set the amount you usually pay. Leave a field blank to turn off that shortcut.</Text>
                  {categories.map(({ kind, name }) => (
                    <View key={kind} style={styles.quickField}>
                      <Text style={styles.inputLabel}>{name} in pesos</Text>
                      <TextInput
                        accessibilityLabel={`Usual ${name} amount in pesos`}
                        editable={!saving}
                        keyboardType="decimal-pad"
                        maxLength={10}
                        onChangeText={(value) => {
                          setQuickDraft((drafts) => ({ ...drafts, [kind]: value }));
                          setFormError('');
                        }}
                        placeholder="0.00"
                        selectTextOnFocus
                        style={styles.input}
                        value={quickDraft[kind] ?? ''}
                      />
                    </View>
                  ))}
                </>
              ) : (
                <>
                  <Text style={styles.inputLabel}>{amountLabel}</Text>
                  <TextInput
                    ref={amountInput}
                    accessibilityLabel={amountLabel}
                    editable={!saving}
                    keyboardType="decimal-pad"
                    maxLength={10}
                    onChangeText={(value) => {
                      setDraft(value);
                      setFormError('');
                      if (form === 'expense') setExpenseAmountEdited(true);
                    }}
                    onSubmitEditing={() => void save()}
                    placeholder="0.00"
                    returnKeyType="done"
                    selectTextOnFocus
                    style={styles.input}
                    value={draft}
                  />
                  {form === 'schedule' && <Text style={styles.secondary}>Include the ride home in your daily fare.</Text>}
                </>
              )}
              {form === 'expense' && (
                <Pressable accessibilityRole="button" disabled={saving}
                  style={styles.usualButton} onPress={() => showAmountForm('quickAdd')}>
                  <Text style={styles.usualLabel}>{Object.keys(quickAdd).length ? 'Edit usual amounts' : 'Set usual amounts'}</Text>
                </Pressable>
              )}
              {form === 'schedule' && onsiteDays.length > 0 && (
                <View style={styles.quickField}>
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: showDayFares }}
                    style={styles.expenseChoice} onPress={() => setShowDayFares((show) => !show)}>
                    <Text style={styles.choiceLabel}>{showDayFares ? 'Hide daily fares' : 'Set different fares by day'}</Text>
                  </Pressable>
                  {showDayFares && (
                    <>
                      <Text style={styles.secondary}>Leave a day blank to use your usual fare.</Text>
                      {schoolDays.map((day, index) => onsiteDays.includes(index) && (
                        <View key={day} style={styles.dailyFare}>
                          <Text style={styles.dailyLabel}>{day}</Text>
                          <TextInput
                            accessibilityLabel={`${day} fare in pesos`}
                            keyboardType="decimal-pad"
                            editable={!saving}
                            maxLength={10}
                            placeholder={draft || 'Usual fare'}
                            style={[styles.input, styles.dailyInput]}
                            value={dayFareDraft[index] ?? ''}
                            onChangeText={(value) => {
                              setDayFareDraft((fares) => ({ ...fares, [index]: value }));
                              setFormError('');
                            }}
                          />
                        </View>
                      ))}
                    </>
                  )}
                </View>
              )}
              {form === 'preview' && (
                <View style={styles.result}>
                  {purchase ? (
                    <>
                      <Text style={styles.secondary}>Balance after purchase</Text>
                      <Text accessibilityLiveRegion="polite" style={styles.resultAmount}>{amount(purchase.balanceAfter)}</Text>
                      <Text style={styles.choiceLabel}>{amount(Math.max(0, purchase.freeAfter))} free to spend</Text>
                      <Text style={styles.secondary}>
                        {purchase.fareShortfall > 0
                          ? `${amount(purchase.fareShortfall)} short of covering your planned fare after this purchase.`
                          : purchase.balanceAfter < 0
                            ? `${amount(-purchase.balanceAfter)} short for this purchase.`
                            : reserved > 0 ? `Pamasahe stays covered with ${amount(reserved)} set aside.`
                              : 'There’s no fare reserved for the rest of this week.'}
                      </Text>
                      {otherReserved > 0 && purchase.freeAfter < 0 && (
                        <Text style={styles.secondary}>{amount(-purchase.freeAfter)} short of covering all your set-asides.</Text>
                      )}
                    </>
                  ) : <Text style={styles.secondary}>Enter a price to preview it.</Text>}
                </View>
              )}
              {form === 'balanceCheck' && balance !== null && (
                <>
                  <View style={styles.result}>
                    <Text style={styles.secondary}>Recorded balance · {amount(balance)}</Text>
                    {difference !== null && (
                      <Text accessibilityLiveRegion="polite" style={styles.choiceLabel}>
                        {difference === 0 ? 'Your balance matches'
                          : `${amount(Math.abs(difference))} ${difference < 0 ? 'less' : 'more'} than recorded`}
                      </Text>
                    )}
                    {difference !== null && difference !== 0 && (
                      <Text style={styles.secondary}>A correction updates your balance and appears separately in History.</Text>
                    )}
                  </View>
                  {difference !== null && difference < 0 && (
                    <Pressable accessibilityRole="button" disabled={saving}
                      onPress={() => showAmountForm('expense', -difference)} style={styles.expenseChoice}>
                      <Text style={styles.choiceLabel}>Log a missing expense</Text>
                    </Pressable>
                  )}
                </>
              )}
              {form === 'newAllowance' && canCarry > 0 && (
                <View style={styles.carryRow}>
                  <Text style={styles.carryLabel}>Carry over {amount(canCarry)}</Text>
                  <Switch
                    accessibilityLabel={`Carry over ${amount(canCarry)}`}
                    disabled={saving}
                    onValueChange={setCarryBalance}
                    value={carryBalance}
                    trackColor={{ false: colors.outline, true: colors.primary }}
                    thumbColor={carryBalance ? colors.onPrimary : colors.surface}
                  />
                </View>
              )}
              {form !== 'expense' && formError !== '' && (
                <Text accessibilityLiveRegion="polite" style={styles.error}>{formError}</Text>
              )}
              {form !== 'expense' && formActions}
            </>
          )}
        </DialogBody>
      </Modal>
      {editingExpense && (
        <ExpenseEditor
          expense={editingExpense}
          onClose={() => setEditingExpense(null)}
          onChanged={() => expenseChanged(editingExpense)}
        />
      )}
      {plannerTool && today && (
        <PlannerTools
          tool={plannerTool}
          today={today}
          date={date}
          onClose={() => setPlannerTool(null)}
          onChanged={refresh}
          onRestored={() => {
            setPlannerTool(null);
            setHistoryPeriod(null);
            setHistoryRevision((revision) => revision + 1);
            setQuickNotice({ message: 'Backup restored' });
            goToTab('today');
            void refresh();
          }}
        />
      )}
      {recapOpen && <WeeklyRecap date={date} onClose={() => setRecapOpen(false)} />}
      {breakdownOpen && today && period && balance !== null && freeToSpend !== null && (
        <BalanceBreakdown balance={balance} freeToSpend={freeToSpend} fare={reserved} fareToday={reservedToday}
          otherReserved={otherReserved} setAsides={today.setAsides} gcash={period.gcashCents}
          onClose={() => setBreakdownOpen(false)} />
      )}
      {setup.tourOpen && <TabiTour replaying={tab === 'settings'} onClose={setup.closeTour} />}
    </SafeAreaView>
  );
}

const useStyles = themedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1 },
  secondary: { color: colors.muted, fontSize: 15 },
  primary: { minHeight: 56, backgroundColor: colors.primary, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  primaryLabel: { color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  saveLabel: { color: colors.onPrimary, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  quickField: { gap: 6 },
  pressed: { opacity: 0.8 },
  sectionTitle: { color: colors.text, fontSize: 21, fontWeight: '700' },
  modalLayout: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 22 },
  dialog: { width: '100%', maxWidth: 400, backgroundColor: colors.surface, borderRadius: 24, padding: 22, gap: 8 },
  expenseChoices: { gap: 8, marginTop: 8 },
  expenseChoice: { minHeight: 48, justifyContent: 'center', borderRadius: 12,
    paddingHorizontal: 14, backgroundColor: colors.tint },
  choiceLabel: { color: colors.text, fontSize: 16, fontWeight: '600' },
  categoryHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  categoryHeading: { color: colors.text, fontSize: 14, fontWeight: '600' },
  categoryToggle: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 3 },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  category: { flexBasis: '31%', minHeight: 48, justifyContent: 'center', alignItems: 'center',
    padding: 5, borderRadius: 12, backgroundColor: colors.tint },
  categorySelected: { backgroundColor: colors.selected },
  categoryLabel: { color: colors.text, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  categoryPrice: { color: colors.muted, fontSize: 12, fontVariant: ['tabular-nums'] },
  usualButton: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 3 },
  usualLabel: { color: colors.accent, fontSize: 14, fontWeight: '600' },
  dailyFare: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dailyLabel: { color: colors.text, flex: 1, fontSize: 15 },
  dailyInput: { minHeight: 48, width: 110, fontSize: 17 },
  result: { backgroundColor: colors.tint, borderRadius: 14, padding: 13, gap: 5, marginTop: 4 },
  resultAmount: { color: colors.text, fontSize: 30, fontWeight: '700', fontVariant: ['tabular-nums'] },
  carryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    minHeight: 48, gap: 12, paddingVertical: 4 },
  carryLabel: { color: colors.text, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  weekEditor: { gap: 8 },
  dayGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  day: { flexBasis: '22%', minHeight: 50, borderRadius: 12, backgroundColor: colors.background,
    borderWidth: 1, borderColor: colors.outline, alignItems: 'center', justifyContent: 'center', padding: 4 },
  selectedDay: { backgroundColor: colors.selected, borderColor: colors.selected },
  dayLabel: { color: colors.text, fontSize: 14, fontWeight: '600' },
  selectedDayLabel: { color: colors.onSelected },
  inputLabel: { color: colors.text, fontSize: 14, fontWeight: '600', marginTop: 10 },
  input: { minHeight: 58, borderRadius: 13, borderWidth: 1, borderColor: colors.outline,
    backgroundColor: colors.background, color: colors.text, fontSize: 25, paddingHorizontal: 14, paddingVertical: 10 },
  error: { color: colors.danger, fontSize: 13 },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  secondaryButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  saveButton: { minWidth: 90, minHeight: 48, marginTop: 0 },
}));
