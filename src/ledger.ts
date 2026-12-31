import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { builtInCategories, type Category, type ExpenseKind } from './categories';
import { dateFromKey, pocketLabels, shiftDate, type Pocket, type SchoolException, type SetAside } from './planning';
import { fareReserve, localDateKey, plannedFare, schoolDayIndex, type CampusOverride, type FareSchedule } from './schoolWeek';

type Entry = {
  id: number;
  cents: number;
  loggedAt: number;
};

export type Expense = Entry & { kind: ExpenseKind; pocket: Pocket; categoryName?: string | null };
export type Activity = Expense | (Entry & { kind: 'baon'; pocket: Pocket }) | (Entry & { kind: 'correction' })
  | (Entry & { kind: 'transfer'; pocket: Pocket });

export type QuickAddAmounts = Partial<Record<ExpenseKind, number>>;

export type AllowancePeriod = {
  id: number;
  startedAt: number;
  closedAt: number | null;
  startingCents: number;
  carriedCents: number;
  carriedGcashCents: number;
  gcashCents: number;
  nextBaonOn: string | null;
  carryPrevious: 0 | 1;
  addedCents: number;
  correctionCents: number;
  spent: number;
};

export type Today = {
  period: AllowancePeriod | null;
  dateKey: string;
  farePaidToday: number;
  recent: Activity[];
  fareSchedule: FareSchedule | null;
  campusOverride: CampusOverride | null;
  quickAdd: QuickAddAmounts;
  frequentExpenseKinds: ExpenseKind[];
  categories: Category[];
  setAsides: SetAside[];
  featuredIponId: number | null;
  schoolExceptions: SchoolException[];
  noSpend: boolean;
  spentToday: boolean;
};

let database: Promise<SQLiteDatabase> | undefined;

const periodTotals = `
  SELECT p.id, p.started_at AS startedAt, p.closed_at AS closedAt,
         p.starting_cents AS startingCents, p.carried_cents AS carriedCents,
         p.carried_gcash_cents AS carriedGcashCents, p.next_baon_on AS nextBaonOn,
         p.carried_gcash_cents +
         (SELECT COALESCE(SUM(cents), 0) FROM baon_topups WHERE period_id = p.id AND pocket = 'gcash') +
         (SELECT COALESCE(SUM(CASE WHEN pocket = 'cash' THEN cents ELSE -cents END), 0)
          FROM pocket_transfers WHERE period_id = p.id) -
         (SELECT COALESCE(SUM(cents), 0) FROM lunches WHERE period_id = p.id AND pocket = 'gcash') -
         (SELECT COALESCE(SUM(cents), 0) FROM fare_payments WHERE period_id = p.id AND pocket = 'gcash') AS gcashCents,
         p.carry_previous AS carryPrevious,
         (SELECT COALESCE(SUM(cents), 0) FROM baon_topups WHERE period_id = p.id) AS addedCents,
         (SELECT COALESCE(SUM(cents), 0) FROM balance_corrections WHERE period_id = p.id) AS correctionCents,
         (SELECT COALESCE(SUM(cents), 0) FROM lunches WHERE period_id = p.id) +
         (SELECT COALESCE(SUM(cents), 0) FROM fare_payments WHERE period_id = p.id) AS spent
  FROM allowance_periods p
`;

export function allowanceBalance(period: AllowancePeriod) {
  return period.startingCents + period.carriedCents + period.addedCents + period.correctionCents - period.spent;
}

async function createAllowancePeriods(tx: SQLiteDatabase) {
  await tx.execAsync(`
    CREATE TABLE allowance_periods (
      id INTEGER PRIMARY KEY,
      started_at INTEGER NOT NULL,
      closed_at INTEGER,
      starting_cents INTEGER NOT NULL CHECK (starting_cents >= 0),
      carried_cents INTEGER NOT NULL DEFAULT 0 CHECK (carried_cents >= 0)
    );
    CREATE UNIQUE INDEX one_open_allowance ON allowance_periods ((1)) WHERE closed_at IS NULL;
    CREATE TABLE baon_topups (
      id INTEGER PRIMARY KEY,
      period_id INTEGER NOT NULL REFERENCES allowance_periods (id),
      cents INTEGER NOT NULL CHECK (cents > 0),
      logged_at INTEGER NOT NULL
    );
    ALTER TABLE lunches ADD COLUMN period_id INTEGER REFERENCES allowance_periods (id);
    ALTER TABLE fare_payments ADD COLUMN period_id INTEGER REFERENCES allowance_periods (id);
    CREATE INDEX lunches_by_period ON lunches (period_id);
    CREATE INDEX fare_by_period ON fare_payments (period_id);
    CREATE INDEX topups_by_period ON baon_topups (period_id);
  `);
  // Keep the original balance and entries together as the first allowance period.
  await tx.runAsync(`
    INSERT INTO allowance_periods (started_at, starting_cents)
    SELECT COALESCE(MIN(first_entry), ?), COALESCE((SELECT cents FROM allowance WHERE id = 1), 0)
    FROM (
      SELECT MIN(logged_at) AS first_entry FROM lunches
      UNION ALL
      SELECT MIN(logged_at) FROM fare_payments
    )
    HAVING MIN(first_entry) IS NOT NULL OR EXISTS (SELECT 1 FROM allowance)
  `, Date.now());
  await tx.execAsync(`
    UPDATE lunches SET period_id = (SELECT id FROM allowance_periods WHERE closed_at IS NULL);
    UPDATE fare_payments SET period_id = (SELECT id FROM allowance_periods WHERE closed_at IS NULL);
  `);
}

async function migrateLedger(db: SQLiteDatabase) {
  await db.withExclusiveTransactionAsync(async (tx) => {
    const version = (await tx.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
    if (version < 1) await createAllowancePeriods(tx);
    if (version < 2) {
      await tx.execAsync(`
        ALTER TABLE allowance_periods ADD COLUMN carry_previous INTEGER NOT NULL DEFAULT 0
          CHECK (carry_previous IN (0, 1));
        UPDATE allowance_periods SET carry_previous = 1 WHERE carried_cents > 0;
        PRAGMA user_version = 2;
      `);
    }
    if (version < 3) {
      await tx.execAsync(`
        ALTER TABLE lunches ADD COLUMN kind TEXT NOT NULL DEFAULT 'lunch';
        ALTER TABLE fare_schedule ADD COLUMN day_fares TEXT NOT NULL DEFAULT '{}';
        CREATE TABLE campus_overrides (
          date_key TEXT PRIMARY KEY NOT NULL,
          mode TEXT NOT NULL CHECK (mode IN ('keep', 'release'))
        );
        CREATE TABLE balance_corrections (
          id INTEGER PRIMARY KEY,
          period_id INTEGER NOT NULL REFERENCES allowance_periods (id),
          cents INTEGER NOT NULL CHECK (cents <> 0),
          logged_at INTEGER NOT NULL
        );
        CREATE INDEX corrections_by_period ON balance_corrections (period_id);
        CREATE TABLE quick_add_presets (
          kind TEXT PRIMARY KEY NOT NULL,
          cents INTEGER NOT NULL CHECK (cents > 0)
        );
        INSERT INTO quick_add_presets (kind, cents)
        SELECT 'lunch', lunch_cents FROM quick_add WHERE lunch_cents IS NOT NULL
        UNION ALL
        SELECT 'pamasahe', pamasahe_cents FROM quick_add WHERE pamasahe_cents IS NOT NULL;
        PRAGMA user_version = 3;
      `);
    }
    if (version < 4) {
      await tx.execAsync(`
        ALTER TABLE allowance_periods ADD COLUMN next_baon_on TEXT;
        ALTER TABLE allowance_periods ADD COLUMN carried_gcash_cents INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE lunches ADD COLUMN pocket TEXT NOT NULL DEFAULT 'cash' CHECK (pocket IN ('cash', 'gcash'));
        ALTER TABLE fare_payments ADD COLUMN pocket TEXT NOT NULL DEFAULT 'cash' CHECK (pocket IN ('cash', 'gcash'));
        ALTER TABLE baon_topups ADD COLUMN pocket TEXT NOT NULL DEFAULT 'cash' CHECK (pocket IN ('cash', 'gcash'));
        CREATE TABLE pocket_transfers (
          id INTEGER PRIMARY KEY,
          period_id INTEGER NOT NULL REFERENCES allowance_periods (id),
          pocket TEXT NOT NULL CHECK (pocket IN ('cash', 'gcash')),
          cents INTEGER NOT NULL CHECK (cents > 0),
          logged_at INTEGER NOT NULL
        );
        CREATE INDEX transfers_by_period ON pocket_transfers (period_id);
        CREATE TABLE set_asides (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL CHECK (length(trim(name)) > 0),
          kind TEXT NOT NULL CHECK (kind IN ('reserve', 'goal')),
          cents INTEGER NOT NULL CHECK (cents >= 0),
          target_cents INTEGER CHECK (target_cents > 0),
          CHECK ((kind = 'goal') = (target_cents IS NOT NULL))
        );
        CREATE TABLE custom_categories (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (length(trim(name)) > 0)
        );
        CREATE TABLE school_exceptions (
          date_key TEXT PRIMARY KEY NOT NULL,
          mode TEXT NOT NULL CHECK (mode IN ('keep', 'release', 'extra')),
          fare_cents INTEGER CHECK (fare_cents >= 0),
          CHECK ((mode = 'extra') = (fare_cents IS NOT NULL))
        );
        INSERT INTO school_exceptions (date_key, mode) SELECT date_key, mode FROM campus_overrides;
        CREATE TABLE no_spend_days (date_key TEXT PRIMARY KEY NOT NULL);
        PRAGMA user_version = 4;
      `);
    }
    if (version < 5) {
      await tx.execAsync(`
        ALTER TABLE school_exceptions ADD COLUMN reason TEXT CHECK (reason IN ('online', 'canceled'));
        PRAGMA user_version = 5;
      `);
    }
    if (version < 6) {
      await tx.execAsync(`
        CREATE TABLE featured_ipon (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          goal_id INTEGER NOT NULL REFERENCES set_asides (id)
        );
        PRAGMA user_version = 6;
      `);
    }
  });
}

async function openLedger() {
  const db = await openDatabaseAsync('tabi.db');
  try {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS allowance (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        cents INTEGER NOT NULL CHECK (cents >= 0)
      );
      CREATE TABLE IF NOT EXISTS lunches (
        id INTEGER PRIMARY KEY,
        cents INTEGER NOT NULL CHECK (cents > 0),
        logged_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS fare_plans (
        week_start TEXT PRIMARY KEY NOT NULL,
        fare_cents INTEGER NOT NULL CHECK (fare_cents >= 0),
        onsite_days TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS fare_schedule (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        fare_cents INTEGER NOT NULL CHECK (fare_cents >= 0),
        onsite_days TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS fare_payments (
        id INTEGER PRIMARY KEY,
        cents INTEGER NOT NULL CHECK (cents > 0),
        paid_on TEXT NOT NULL,
        logged_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS fare_payments_by_day ON fare_payments (paid_on);
      CREATE TABLE IF NOT EXISTS quick_add (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        lunch_cents INTEGER CHECK (lunch_cents > 0),
        pamasahe_cents INTEGER CHECK (pamasahe_cents > 0)
      );
    `);
    // Use the latest saved week as the repeating schedule for existing installs.
    await db.execAsync(`
      INSERT OR IGNORE INTO fare_schedule (id, fare_cents, onsite_days)
      SELECT 1, fare_cents, onsite_days FROM fare_plans ORDER BY week_start DESC LIMIT 1;
    `);
    await migrateLedger(db);
    return db;
  } catch (error) {
    await db.closeAsync().catch(() => {});
    throw error;
  }
}

export function getDatabase() {
  database ??= openLedger().catch((error: unknown) => {
    database = undefined;
    throw error;
  });
  return database;
}

async function readFunds(db: SQLiteDatabase, dateKey: string) {
  const period = await db.getFirstAsync<AllowancePeriod>(`${periodTotals} WHERE p.closed_at IS NULL`);
  // Fare paid earlier today still counts toward today's travel, even after a reset.
  const fare = await db.getFirstAsync<{ paid: number }>(`
    SELECT COALESCE(SUM(cents), 0) AS paid FROM fare_payments WHERE paid_on = ?
  `, dateKey);
  const schedule = await db.getFirstAsync<{ fareCents: number; onsiteDays: string; dayFares: string }>(`
    SELECT fare_cents AS fareCents, onsite_days AS onsiteDays, day_fares AS dayFares
    FROM fare_schedule WHERE id = 1
  `);
  const fareSchedule = schedule && {
    fareCents: schedule.fareCents,
    onsiteDays: JSON.parse(schedule.onsiteDays) as number[],
    dayFares: JSON.parse(schedule.dayFares) as FareSchedule['dayFares'],
  };
  const schoolExceptions = await db.getAllAsync<SchoolException>(`
    SELECT date_key AS dateKey, mode, fare_cents AS fareCents, reason
    FROM school_exceptions WHERE date_key >= ? ORDER BY date_key
  `, dateKey);
  const setAsides = await db.getAllAsync<SetAside>(`
    SELECT id, name, kind, cents, target_cents AS targetCents FROM set_asides ORDER BY id
  `);
  return { period, farePaidToday: fare?.paid ?? 0, fareSchedule, schoolExceptions, setAsides };
}

export async function readToday(dateKey: string): Promise<Today> {
  const db = await getDatabase();
  const funds = await readFunds(db, dateKey);
  const recent = funds.period ? await readActivity(db, funds.period.id, 5) : [];
  const override = funds.schoolExceptions.find((entry) => entry.dateKey === dateKey);
  const featured = await db.getFirstAsync<{ goalId: number }>('SELECT goal_id AS goalId FROM featured_ipon');
  const custom = await db.getAllAsync<Category>(`
    SELECT 'custom:' || id AS kind, name FROM custom_categories ORDER BY id
  `);
  const checkIn = await db.getFirstAsync('SELECT 1 FROM no_spend_days WHERE date_key = ?', dateKey);
  const date = dateFromKey(dateKey);
  const spentToday = await hasSpending(db, date);
  const presets = await db.getAllAsync<{ kind: ExpenseKind; cents: number }>('SELECT kind, cents FROM quick_add_presets');
  const quickAdd = Object.fromEntries(presets.map(({ kind, cents }) => [kind, cents])) as QuickAddAmounts;
  const recentKinds = await db.getAllAsync<{ kind: ExpenseKind }>(`
    SELECT kind FROM (
      SELECT kind, logged_at FROM lunches WHERE logged_at >= $start AND logged_at < $end
      UNION ALL
      SELECT 'pamasahe', logged_at FROM fare_payments WHERE logged_at >= $start AND logged_at < $end
    )
    GROUP BY kind ORDER BY COUNT(*) DESC, MAX(logged_at) DESC, kind
  `, { $start: shiftDate(date, -29).setHours(0, 0, 0, 0), $end: shiftDate(date, 1).setHours(0, 0, 0, 0) });
  return { ...funds, dateKey, recent, quickAdd,
    frequentExpenseKinds: recentKinds.map(({ kind }) => kind),
    campusOverride: override?.mode === 'extra' ? null : override?.mode ?? null,
    categories: [...builtInCategories, ...custom], featuredIponId: featured?.goalId ?? null,
    noSpend: Boolean(checkIn), spentToday };
}

const expenseActivity = `
  SELECT l.id, l.kind, l.cents, l.logged_at AS loggedAt, l.pocket, c.name AS categoryName, l.period_id AS periodId
  FROM lunches l LEFT JOIN custom_categories c ON l.kind = 'custom:' || c.id
  UNION ALL
  SELECT id, 'pamasahe', cents, logged_at, pocket, NULL, period_id FROM fare_payments
`;

function readActivity(db: SQLiteDatabase, periodId: number, limit: number) {
  return db.getAllAsync<Activity>(`
    SELECT id, kind, cents, loggedAt, pocket, categoryName FROM (${expenseActivity}) WHERE periodId = $period
    UNION ALL
    SELECT id, 'baon', cents, logged_at, pocket, NULL FROM baon_topups WHERE period_id = $period
    UNION ALL
    SELECT id, 'correction', cents, logged_at, NULL, NULL FROM balance_corrections WHERE period_id = $period
    UNION ALL
    SELECT id, 'transfer', cents, logged_at, pocket, NULL FROM pocket_transfers WHERE period_id = $period
    ORDER BY loggedAt DESC, id DESC, kind LIMIT $limit
  `, { $period: periodId, $limit: limit });
}

export async function readAllowanceHistory() {
  const db = await getDatabase();
  return db.getAllAsync<AllowancePeriod>(`${periodTotals} ORDER BY p.id DESC`);
}

export async function readPeriodActivity(periodId: number) {
  return readActivity(await getDatabase(), periodId, -1);
}

export async function readExpenseHistory() {
  const db = await getDatabase();
  return db.getAllAsync<Expense & { periodId: number }>(`${expenseActivity} ORDER BY loggedAt DESC, id DESC, kind`);
}

export async function setAllowance(cents: number) {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (tx) => {
    const result = await tx.runAsync('UPDATE allowance_periods SET starting_cents = ? WHERE closed_at IS NULL', cents);
    if (!result.changes) {
      await tx.runAsync('INSERT INTO allowance_periods (started_at, starting_cents) VALUES (?, ?)', Date.now(), cents);
    }
  });
}

export async function startNewAllowance(cents: number, carryBalance: boolean) {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (tx) => {
    const previous = await tx.getFirstAsync<AllowancePeriod>(`${periodTotals} WHERE p.closed_at IS NULL`);
    if (!previous) throw new Error('There is no current allowance to close.');

    const now = Date.now();
    const carry = carryBalance ? Math.max(0, allowanceBalance(previous)) : 0;
    await tx.runAsync('UPDATE allowance_periods SET closed_at = ? WHERE id = ?', now, previous.id);
    await tx.runAsync(`
      INSERT INTO allowance_periods (started_at, starting_cents, carried_cents, carry_previous, carried_gcash_cents)
      VALUES (?, ?, ?, ?, ?)
    `, now, cents, carry, carryBalance ? 1 : 0, Math.min(carry, Math.max(0, previous.gcashCents)));
  });
}

export async function addBaon(cents: number, pocket: Pocket = 'cash') {
  const db = await getDatabase();
  const result = await db.runAsync(`
    INSERT INTO baon_topups (period_id, cents, logged_at, pocket)
    SELECT id, ?, ?, ? FROM allowance_periods WHERE closed_at IS NULL
  `, cents, Date.now(), pocket);
  if (!result.changes) throw new Error('Set an allowance before adding baon.');
}

export async function recordBalanceCorrection(periodId: number, actualCents: number) {
  if (!Number.isSafeInteger(actualCents) || actualCents < 0) throw new Error('Enter a valid balance.');
  const db = await getDatabase();
  let difference = 0;
  await db.withExclusiveTransactionAsync(async (tx) => {
    const period = await tx.getFirstAsync<AllowancePeriod>(
      `${periodTotals} WHERE p.id = ? AND p.closed_at IS NULL`, periodId);
    if (!period) throw new Error('Your allowance period changed. Check your balance again.');
    difference = actualCents - allowanceBalance(period);
    if (difference !== 0) {
      await tx.runAsync('INSERT INTO balance_corrections (period_id, cents, logged_at) VALUES (?, ?, ?)',
        period.id, difference, Date.now());
    }
  });
  return difference;
}

export async function logExpense(kind: ExpenseKind, cents: number, date: Date, pocket: Pocket = 'cash'): Promise<Expense> {
  const db = await getDatabase();
  const loggedAt = date.getTime();
  let id = 0;
  await db.withExclusiveTransactionAsync(async (tx) => {
    const result = kind !== 'pamasahe'
      ? await tx.runAsync(`
        INSERT INTO lunches (period_id, kind, cents, logged_at, pocket)
        SELECT id, ?, ?, ?, ? FROM allowance_periods WHERE closed_at IS NULL
      `, kind, cents, loggedAt, pocket)
      : await tx.runAsync(`
        INSERT INTO fare_payments (period_id, cents, paid_on, logged_at, pocket)
        SELECT id, ?, ?, ?, ? FROM allowance_periods WHERE closed_at IS NULL
      `, cents, localDateKey(date), loggedAt, pocket);
    if (!result.changes) throw new Error('Set an allowance before logging expenses.');
    id = result.lastInsertRowId;
    await tx.runAsync('DELETE FROM no_spend_days WHERE date_key = ?', localDateKey(date));
  });
  return { id, kind, cents, loggedAt, pocket };
}

export async function undoExpense(expense: Expense) {
  const db = await getDatabase();
  const table = expenseTable(expense.kind);
  const result = await db.runAsync(`
    DELETE FROM ${table} WHERE id = ? AND cents = ? AND logged_at = ? AND ${storedKind(expense.kind)} = ?
      AND period_id = (SELECT id FROM allowance_periods WHERE closed_at IS NULL)
  `, expense.id, expense.cents, expense.loggedAt, expense.kind);
  return result.changes === 1;
}

function expenseTable(kind: ExpenseKind) {
  return kind === 'pamasahe' ? 'fare_payments' : 'lunches';
}

function storedKind(kind: ExpenseKind) {
  return kind === 'pamasahe' ? "'pamasahe'" : 'kind';
}

async function findExpensePeriod(db: SQLiteDatabase, expense: Expense) {
  return db.getFirstAsync<{ periodId: number }>(`
    SELECT period_id AS periodId FROM ${expenseTable(expense.kind)}
    WHERE id = ? AND cents = ? AND logged_at = ? AND ${storedKind(expense.kind)} = ?
  `, expense.id, expense.cents, expense.loggedAt, expense.kind);
}

async function periodForDate(db: SQLiteDatabase, date: Date) {
  const nextMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
  return await db.getFirstAsync<{ id: number }>(`
    SELECT id FROM allowance_periods WHERE started_at < ? ORDER BY started_at DESC, id DESC LIMIT 1
  `, nextMidnight) ?? await db.getFirstAsync<{ id: number }>(`
    SELECT id FROM allowance_periods ORDER BY id LIMIT 1
  `);
}

async function recalculateCarryover(db: SQLiteDatabase, fromPeriod: number) {
  const periods = await db.getAllAsync<AllowancePeriod>(`${periodTotals} WHERE p.id >= ? ORDER BY p.id`, fromPeriod);
  let previous: AllowancePeriod | undefined;
  for (const period of periods) {
    if (previous && period.carryPrevious) {
      const carried = Math.max(0, allowanceBalance(previous));
      const gcash = Math.min(carried, Math.max(0, previous.gcashCents));
      if (carried !== period.carriedCents || gcash !== period.carriedGcashCents) {
        await db.runAsync('UPDATE allowance_periods SET carried_cents = ?, carried_gcash_cents = ? WHERE id = ?',
          carried, gcash, period.id);
        period.carriedCents = carried;
        period.gcashCents += gcash - period.carriedGcashCents;
        period.carriedGcashCents = gcash;
      }
    }
    previous = period;
  }
}

export async function updateExpense(expense: Expense, cents: number, date: Date, pocket: Pocket = expense.pocket) {
  const now = new Date();
  const dateKey = localDateKey(date);
  if (!Number.isFinite(date.getTime()) || dateKey > localDateKey(now)) {
    throw new Error('Choose today or an earlier date.');
  }
  const original = new Date(expense.loggedAt);
  const dateChanged = dateKey !== localDateKey(original);
  const newTime = new Date(date.getFullYear(), date.getMonth(), date.getDate(),
    original.getHours(), original.getMinutes(), original.getSeconds(), original.getMilliseconds());
  const loggedAt = dateChanged ? Math.min(newTime.getTime(), now.getTime()) : expense.loggedAt;
  const db = await getDatabase();
  let updated = false;

  await db.withExclusiveTransactionAsync(async (tx) => {
    const source = await findExpensePeriod(tx, expense);
    if (!source) return;
    const target = dateChanged ? await periodForDate(tx, date) : null;
    const periodId = target?.id ?? source.periodId;
    if (expense.kind === 'pamasahe') {
      await tx.runAsync(`
        UPDATE fare_payments SET cents = ?, logged_at = ?, period_id = ?, paid_on = COALESCE(?, paid_on), pocket = ?
        WHERE id = ?
      `, cents, loggedAt, periodId, dateChanged ? dateKey : null, pocket, expense.id);
    } else {
      await tx.runAsync('UPDATE lunches SET cents = ?, logged_at = ?, period_id = ?, pocket = ? WHERE id = ?',
        cents, loggedAt, periodId, pocket, expense.id);
    }
    await tx.runAsync('DELETE FROM no_spend_days WHERE date_key = ?', dateKey);
    await recalculateCarryover(tx, Math.min(source.periodId, periodId));
    updated = true;
  });
  return updated;
}

export async function deleteExpense(expense: Expense) {
  const db = await getDatabase();
  let deleted = false;
  await db.withExclusiveTransactionAsync(async (tx) => {
    const source = await findExpensePeriod(tx, expense);
    if (!source) return;
    await tx.runAsync(`DELETE FROM ${expenseTable(expense.kind)} WHERE id = ?`, expense.id);
    await recalculateCarryover(tx, source.periodId);
    deleted = true;
  });
  return deleted;
}

export async function setQuickAdd(amounts: QuickAddAmounts) {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync('DELETE FROM quick_add_presets');
    for (const [kind, cents] of Object.entries(amounts)) {
      if (cents !== undefined) {
        await tx.runAsync('INSERT INTO quick_add_presets (kind, cents) VALUES (?, ?)', kind, cents);
      }
    }
  });
}

export async function setFareSchedule(schedule: FareSchedule) {
  const db = await getDatabase();
  await db.runAsync(`
    INSERT INTO fare_schedule (id, fare_cents, onsite_days, day_fares) VALUES (1, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET
      fare_cents = excluded.fare_cents, onsite_days = excluded.onsite_days, day_fares = excluded.day_fares
  `, schedule.fareCents, JSON.stringify(schedule.onsiteDays), JSON.stringify(schedule.dayFares));
}

export async function setCampusOverride(dateKey: string, mode: CampusOverride | null) {
  return setSchoolException(dateKey, mode, null);
}

export async function setSchoolException(
  dateKey: string, mode: SchoolException['mode'] | null, fareCents: number | null,
  reason: SchoolException['reason'] = null,
) {
  const db = await getDatabase();
  if (mode === null) {
    await db.runAsync('DELETE FROM school_exceptions WHERE date_key = ?', dateKey);
  } else {
    await db.runAsync(`
      INSERT INTO school_exceptions (date_key, mode, fare_cents, reason) VALUES (?, ?, ?, ?)
      ON CONFLICT (date_key) DO UPDATE SET mode = excluded.mode, fare_cents = excluded.fare_cents, reason = excluded.reason
    `, dateKey, mode, fareCents, reason);
  }
}

export async function setNextBaon(periodId: number, dateKey: string | null) {
  const db = await getDatabase();
  const result = await db.runAsync('UPDATE allowance_periods SET next_baon_on = ? WHERE id = ? AND closed_at IS NULL',
    dateKey, periodId);
  if (!result.changes) throw new Error('Set a current allowance first.');
}

export async function saveSetAside(item: Omit<SetAside, 'id'>, id?: number) {
  const db = await getDatabase();
  if (id === undefined) {
    await db.runAsync('INSERT INTO set_asides (name, kind, cents, target_cents) VALUES (?, ?, ?, ?)',
      item.name, item.kind, item.cents, item.targetCents);
  } else {
    await db.runAsync('UPDATE set_asides SET name = ?, cents = ?, target_cents = ? WHERE id = ? AND kind = ?',
      item.name, item.cents, item.targetCents, id, item.kind);
  }
}

export async function addToIpon(goalId: number, cents: number) {
  if (!Number.isSafeInteger(cents) || cents <= 0) throw new Error('Enter an amount above ₱0.');
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (tx) => {
    const date = new Date();
    const { period, fareSchedule, farePaidToday, schoolExceptions, setAsides } = await readFunds(tx, localDateKey(date));
    if (!period) throw new Error('Set your allowance before adding to Ipon.');
    if (!setAsides.some(({ id, kind }) => id === goalId && kind === 'goal')) {
      throw new Error('This Ipon goal is no longer available.');
    }
    const { reserved } = fareReserve(date, fareSchedule, farePaidToday, schoolExceptions);
    const otherReserved = setAsides.reduce((total, item) => total + item.cents, 0);
    if (cents > allowanceBalance(period) - reserved - otherReserved) {
      throw new Error('You don’t have enough free to spend for this amount.');
    }
    await tx.runAsync("UPDATE set_asides SET cents = cents + ? WHERE id = ? AND kind = 'goal'", cents, goalId);
  });
}

export async function releaseSetAside(id: number) {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync('DELETE FROM featured_ipon WHERE goal_id = ?', id);
    await tx.runAsync('DELETE FROM set_asides WHERE id = ?', id);
  });
}

export async function setFeaturedIpon(goalId: number | null) {
  const db = await getDatabase();
  if (goalId === null) {
    await db.runAsync('DELETE FROM featured_ipon WHERE id = 1');
    return;
  }
  const result = await db.runAsync(`
    INSERT INTO featured_ipon (id, goal_id)
      SELECT 1, id FROM set_asides WHERE id = ? AND kind = 'goal'
      ON CONFLICT (id) DO UPDATE SET goal_id = excluded.goal_id
  `, goalId);
  if (!result.changes) throw new Error('This Ipon goal is no longer available.');
}

export async function addCustomCategory(name: string) {
  const db = await getDatabase();
  if (builtInCategories.some((category) => category.name.toLowerCase() === name.toLowerCase())) {
    throw new Error('That category already exists.');
  }
  const result = await db.runAsync('INSERT OR IGNORE INTO custom_categories (name) VALUES (?)', name);
  if (!result.changes) throw new Error('That category already exists.');
}

export async function transferPocket(from: Pocket, cents: number) {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (tx) => {
    const active = await tx.getFirstAsync<AllowancePeriod>(`${periodTotals} WHERE p.closed_at IS NULL`);
    if (!active) throw new Error('Set an allowance first.');
    const available = from === 'gcash' ? active.gcashCents : allowanceBalance(active) - active.gcashCents;
    if (cents > available) throw new Error(`Enter an amount within your ${pocketLabels[from]} balance.`);
    await tx.runAsync('INSERT INTO pocket_transfers (period_id, pocket, cents, logged_at) VALUES (?, ?, ?, ?)',
      active.id, from, cents, Date.now());
  });
}

function midnight(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

async function hasSpending(db: SQLiteDatabase, date: Date) {
  const start = midnight(date);
  const end = midnight(shiftDate(date, 1));
  const result = await db.getFirstAsync(`
    SELECT 1 FROM lunches WHERE logged_at >= $start AND logged_at < $end
    UNION ALL
    SELECT 1 FROM fare_payments WHERE paid_on = $day LIMIT 1
  `, { $start: start, $end: end, $day: localDateKey(date) });
  return Boolean(result);
}

export async function setNoSpend(date: Date, checked: boolean) {
  const db = await getDatabase();
  const key = localDateKey(date);
  await db.withExclusiveTransactionAsync(async (tx) => {
    if (!checked) {
      await tx.runAsync('DELETE FROM no_spend_days WHERE date_key = ?', key);
      return;
    }
    if (await hasSpending(tx, date)) throw new Error('You already logged spending for this day.');
    await tx.runAsync('INSERT OR IGNORE INTO no_spend_days (date_key) VALUES (?)', key);
  });
}

export async function readWeeklyRecap(date: Date) {
  const db = await getDatabase();
  const monday = shiftDate(date, -schoolDayIndex(date));
  const nextMonday = shiftDate(monday, 7);
  const start = midnight(monday);
  const end = midnight(nextMonday);
  const from = localDateKey(monday);
  const to = localDateKey(nextMonday);
  const byCategory = await db.getAllAsync<{ kind: ExpenseKind; cents: number; categoryName: string | null }>(`
    SELECT x.kind, SUM(x.cents) AS cents, c.name AS categoryName
    FROM (
      SELECT kind, cents FROM lunches WHERE logged_at >= $start AND logged_at < $end
      UNION ALL
      SELECT 'pamasahe', cents FROM fare_payments WHERE paid_on >= $from AND paid_on < $to
    ) x LEFT JOIN custom_categories c ON x.kind = 'custom:' || c.id
    GROUP BY x.kind, c.name ORDER BY cents DESC
  `, { $start: start, $end: end, $from: from, $to: to });
  const summary = await db.getFirstAsync<{ carried: number; checkIns: number }>(`
    SELECT (SELECT COALESCE(SUM(carried_cents), 0) FROM allowance_periods
            WHERE started_at >= $start AND started_at < $end) AS carried,
           (SELECT COUNT(*) FROM no_spend_days WHERE date_key >= $from AND date_key < $to) AS checkIns
  `, { $start: start, $end: end, $from: from, $to: to });
  const { fareSchedule } = await readToday(localDateKey(new Date()));
  const exceptions = await db.getAllAsync<SchoolException>(`
    SELECT date_key AS dateKey, mode, fare_cents AS fareCents, reason
    FROM school_exceptions WHERE date_key >= ? AND date_key < ?
  `, from, to);
  const planned = Array.from({ length: 7 }, (_, day) => plannedFare(shiftDate(monday, day), fareSchedule, exceptions))
    .reduce((total, cents) => total + cents, 0);
  return {
    monday, sunday: shiftDate(monday, 6), byCategory, planned,
    spent: byCategory.reduce((total, entry) => total + entry.cents, 0),
    actualFare: byCategory.find((entry) => entry.kind === 'pamasahe')?.cents ?? 0,
    carried: summary?.carried ?? 0, checkIns: summary?.checkIns ?? 0,
  };
}
