import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

type Lunch = {
  id: number;
  cents: number;
  loggedAt: number;
};

type Totals = {
  allowance: number | null;
  spent: number;
};

export type Today = Totals & { recent: Lunch[] };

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

export async function readToday(): Promise<Today> {
  const db = await getDatabase();
  const totals = await db.getFirstAsync<Totals>(`
    SELECT (SELECT cents FROM allowance WHERE id = 1) AS allowance,
           COALESCE(SUM(cents), 0) AS spent
    FROM lunches
  `);
  if (!totals) {
    throw new Error('Tabi could not read the allowance totals.');
  }

  const recent = await db.getAllAsync<Lunch>(`
    SELECT id, cents, logged_at AS loggedAt
    FROM lunches ORDER BY id DESC LIMIT 5
  `);
  return { ...totals, recent };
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
