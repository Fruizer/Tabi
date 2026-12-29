import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { localDateKey, type FareSchedule } from './schoolWeek';

export type ExpenseKind = 'lunch' | 'pamasahe';

export type Expense = {
  id: number;
  kind: ExpenseKind;
  cents: number;
  loggedAt: number;
};

export type Activity = Expense | { id: number; kind: 'baon'; cents: number; loggedAt: number };

export type QuickAddAmounts = Record<ExpenseKind, number | null>;

export type AllowancePeriod = {
  id: number;
  startedAt: number;
  closedAt: number | null;
  startingCents: number;
  carriedCents: number;
  addedCents: number;
  spent: number;
};

export type Today = {
  period: AllowancePeriod | null;
  dateKey: string;
  farePaidToday: number;
  recent: Activity[];
  fareSchedule: FareSchedule | null;
  quickAdd: QuickAddAmounts;
};

let database: Promise<SQLiteDatabase> | undefined;

const periodTotals = `
  SELECT p.id, p.started_at AS startedAt, p.closed_at AS closedAt,
         p.starting_cents AS startingCents, p.carried_cents AS carriedCents,
         (SELECT COALESCE(SUM(cents), 0) FROM baon_topups WHERE period_id = p.id) AS addedCents,
         (SELECT COALESCE(SUM(cents), 0) FROM lunches WHERE period_id = p.id) +
         (SELECT COALESCE(SUM(cents), 0) FROM fare_payments WHERE period_id = p.id) AS spent
  FROM allowance_periods p
`;

export function allowanceBalance(period: AllowancePeriod) {
  return period.startingCents + period.carriedCents + period.addedCents - period.spent;
}

async function migrateAllowancePeriods(db: SQLiteDatabase) {
  await db.withExclusiveTransactionAsync(async (tx) => {
    const version = await tx.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    if (version && version.user_version >= 1) return;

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
      PRAGMA user_version = 1;
    `);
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
    await migrateAllowancePeriods(db);
    return db;
  } catch (error) {
    await db.closeAsync().catch(() => {});
    throw error;
  }
}

function getDatabase() {
  database ??= openLedger().catch((error: unknown) => {
    database = undefined;
    throw error;
  });
  return database;
}

export async function readToday(dateKey: string): Promise<Today> {
  const db = await getDatabase();
  const period = await db.getFirstAsync<AllowancePeriod>(`${periodTotals} WHERE p.closed_at IS NULL`);
  // Fare paid earlier today still counts toward today's travel, even after a reset.
  const fare = await db.getFirstAsync<{ paid: number }>(`
    SELECT COALESCE(SUM(cents), 0) AS paid FROM fare_payments WHERE paid_on = ?
  `, dateKey);
  const recent = period ? await readActivity(db, period.id, 5) : [];
  const schedule = await db.getFirstAsync<{ fareCents: number; onsiteDays: string }>(`
    SELECT fare_cents AS fareCents, onsite_days AS onsiteDays
    FROM fare_schedule WHERE id = 1
  `);
  const fareSchedule = schedule && {
    fareCents: schedule.fareCents,
    onsiteDays: JSON.parse(schedule.onsiteDays) as number[],
  };
  const quickAdd = await db.getFirstAsync<QuickAddAmounts>(`
    SELECT lunch_cents AS lunch, pamasahe_cents AS pamasahe FROM quick_add WHERE id = 1
  `);
  return { period, farePaidToday: fare?.paid ?? 0, dateKey, recent, fareSchedule,
    quickAdd: quickAdd ?? { lunch: null, pamasahe: null } };
}

function readActivity(db: SQLiteDatabase, periodId: number, limit: number) {
  return db.getAllAsync<Activity>(`
    SELECT id, 'lunch' AS kind, cents, logged_at AS loggedAt FROM lunches WHERE period_id = $period
    UNION ALL
    SELECT id, 'pamasahe' AS kind, cents, logged_at AS loggedAt FROM fare_payments WHERE period_id = $period
    UNION ALL
    SELECT id, 'baon' AS kind, cents, logged_at AS loggedAt FROM baon_topups WHERE period_id = $period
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
      INSERT INTO allowance_periods (started_at, starting_cents, carried_cents) VALUES (?, ?, ?)
    `, now, cents, carry);
  });
}

export async function addBaon(cents: number) {
  const db = await getDatabase();
  const result = await db.runAsync(`
    INSERT INTO baon_topups (period_id, cents, logged_at)
    SELECT id, ?, ? FROM allowance_periods WHERE closed_at IS NULL
  `, cents, Date.now());
  if (!result.changes) throw new Error('Set an allowance before adding baon.');
}

export async function logExpense(kind: ExpenseKind, cents: number, date: Date): Promise<Expense> {
  const db = await getDatabase();
  const loggedAt = date.getTime();
  const result = kind === 'lunch'
    ? await db.runAsync(`
      INSERT INTO lunches (period_id, cents, logged_at)
      SELECT id, ?, ? FROM allowance_periods WHERE closed_at IS NULL
    `, cents, loggedAt)
    : await db.runAsync(`
      INSERT INTO fare_payments (period_id, cents, paid_on, logged_at)
      SELECT id, ?, ?, ? FROM allowance_periods WHERE closed_at IS NULL
    `, cents, localDateKey(date), loggedAt);
  if (!result.changes) throw new Error('Set an allowance before logging expenses.');
  return { id: result.lastInsertRowId, kind, cents, loggedAt };
}

export async function undoExpense(expense: Expense) {
  const db = await getDatabase();
  const table = expense.kind === 'lunch' ? 'lunches' : 'fare_payments';
  const result = await db.runAsync(`
    DELETE FROM ${table} WHERE id = ? AND cents = ? AND logged_at = ?
      AND period_id = (SELECT id FROM allowance_periods WHERE closed_at IS NULL)
  `, expense.id, expense.cents, expense.loggedAt);
  return result.changes === 1;
}

export async function setQuickAdd(amounts: QuickAddAmounts) {
  const db = await getDatabase();
  await db.runAsync(`
    INSERT INTO quick_add (id, lunch_cents, pamasahe_cents) VALUES (1, ?, ?)
    ON CONFLICT (id) DO UPDATE SET
      lunch_cents = excluded.lunch_cents, pamasahe_cents = excluded.pamasahe_cents
  `, amounts.lunch, amounts.pamasahe);
}

export async function setFareSchedule(schedule: FareSchedule) {
  const db = await getDatabase();
  await db.runAsync(`
    INSERT INTO fare_schedule (id, fare_cents, onsite_days) VALUES (1, ?, ?)
    ON CONFLICT (id) DO UPDATE SET
      fare_cents = excluded.fare_cents, onsite_days = excluded.onsite_days
  `, schedule.fareCents, JSON.stringify(schedule.onsiteDays));
}
