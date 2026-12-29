import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

type Expense = {
  id: number;
  kind: 'lunch' | 'pamasahe';
  cents: number;
  loggedAt: number;
};

type Totals = {
  allowance: number | null;
  spent: number;
  farePaidToday: number;
};

export type FareSchedule = {
  fareCents: number;
  onsiteDays: number[];
};

export type Today = Totals & {
  dateKey: string;
  recent: Expense[];
  fareSchedule: FareSchedule | null;
};

let database: Promise<SQLiteDatabase> | undefined;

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
    `);
    // Use the latest saved week as the repeating schedule for existing installs.
    await db.execAsync(`
      INSERT OR IGNORE INTO fare_schedule (id, fare_cents, onsite_days)
      SELECT 1, fare_cents, onsite_days FROM fare_plans ORDER BY week_start DESC LIMIT 1;
    `);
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
  const totals = await db.getFirstAsync<Totals>(`
    SELECT (SELECT cents FROM allowance WHERE id = 1) AS allowance,
           (SELECT COALESCE(SUM(cents), 0) FROM lunches) +
           (SELECT COALESCE(SUM(cents), 0) FROM fare_payments) AS spent,
           (SELECT COALESCE(SUM(cents), 0) FROM fare_payments WHERE paid_on = ?) AS farePaidToday
  `, dateKey);
  if (!totals) {
    throw new Error('Tabi could not read the allowance totals.');
  }

  const recent = await db.getAllAsync<Expense>(`
    SELECT id, 'lunch' AS kind, cents, logged_at AS loggedAt FROM lunches
    UNION ALL
    SELECT id, 'pamasahe' AS kind, cents, logged_at AS loggedAt FROM fare_payments
    ORDER BY loggedAt DESC, id DESC, kind LIMIT 5
  `);
  const schedule = await db.getFirstAsync<{ fareCents: number; onsiteDays: string }>(`
    SELECT fare_cents AS fareCents, onsite_days AS onsiteDays
    FROM fare_schedule WHERE id = 1
  `);
  const fareSchedule = schedule && {
    fareCents: schedule.fareCents,
    onsiteDays: JSON.parse(schedule.onsiteDays) as number[],
  };
  return { ...totals, dateKey, recent, fareSchedule };
}

export async function setAllowance(cents: number) {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT INTO allowance (id, cents) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET cents = excluded.cents',
    cents,
  );
}

export async function logLunch(cents: number) {
  const db = await getDatabase();
  await db.runAsync('INSERT INTO lunches (cents, logged_at) VALUES (?, ?)', cents, Date.now());
}

export async function logPamasahe(cents: number, dateKey: string, loggedAt: number) {
  const db = await getDatabase();
  await db.runAsync('INSERT INTO fare_payments (cents, paid_on, logged_at) VALUES (?, ?, ?)',
    cents, dateKey, loggedAt);
}

export async function setFareSchedule(schedule: FareSchedule) {
  const db = await getDatabase();
  await db.runAsync(`
    INSERT INTO fare_schedule (id, fare_cents, onsite_days) VALUES (1, ?, ?)
    ON CONFLICT (id) DO UPDATE SET
      fare_cents = excluded.fare_cents, onsite_days = excluded.onsite_days
  `, schedule.fareCents, JSON.stringify(schedule.onsiteDays));
}
