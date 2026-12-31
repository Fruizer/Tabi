import { Directory, File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { expenseKinds } from './categories';
import { getDatabase } from './ledger';

const tables = {
  allowance_periods: ['id', 'started_at', 'closed_at', 'starting_cents', 'carried_cents',
    'carry_previous', 'next_baon_on', 'carried_gcash_cents'],
  lunches: ['id', 'cents', 'logged_at', 'period_id', 'kind', 'pocket'],
  fare_payments: ['id', 'cents', 'paid_on', 'logged_at', 'period_id', 'pocket'],
  baon_topups: ['id', 'period_id', 'cents', 'logged_at', 'pocket'],
  balance_corrections: ['id', 'period_id', 'cents', 'logged_at'],
  pocket_transfers: ['id', 'period_id', 'pocket', 'cents', 'logged_at'],
  fare_schedule: ['id', 'fare_cents', 'onsite_days', 'day_fares'],
  school_exceptions: ['date_key', 'mode', 'fare_cents', 'reason'],
  quick_add_presets: ['kind', 'cents'],
  custom_categories: ['id', 'name'],
  set_asides: ['id', 'name', 'kind', 'cents', 'target_cents'],
  no_spend_days: ['date_key'],
} as const;

type Table = keyof typeof tables;
type Value = string | number | null;
type Backup = {
  format: 'tabi'; version: 1; createdAt?: number; featuredIponId?: number; data: Record<Table, Value[][]>;
};

const names = Object.keys(tables) as Table[];
const textColumns = new Set(['kind', 'date_key', 'paid_on', 'next_baon_on', 'onsite_days',
  'day_fares', 'mode', 'pocket', 'name', 'reason']);

function backupDate(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= 8.64e15
    ? value : undefined;
}

function validate(column: string, value: unknown): boolean {
  if (value === null) return ['next_baon_on', 'closed_at', 'target_cents', 'fare_cents', 'reason'].includes(column);
  if (!textColumns.has(column)) return typeof value === 'number' && Number.isSafeInteger(value);
  if (typeof value !== 'string') return false;
  if (['date_key', 'paid_on', 'next_baon_on'].includes(column)) {
    const time = Date.parse(`${value}T00:00:00Z`);
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(time)
      && new Date(time).toISOString().slice(0, 10) === value;
  }
  if (column === 'onsite_days') {
    const days: unknown = JSON.parse(value);
    return Array.isArray(days) && days.every((day) => Number.isInteger(day) && day >= 0 && day < 7)
      && new Set(days).size === days.length;
  }
  if (column === 'day_fares') {
    const fares: unknown = JSON.parse(value);
    return Boolean(fares && typeof fares === 'object' && !Array.isArray(fares)
      && Object.entries(fares).every(([day, cents]) => /^[0-6]$/.test(day)
        && Number.isSafeInteger(cents) && cents >= 0));
  }
  return value.length > 0 && value.length <= 100;
}

export function parseBackup(contents: string): Backup {
  try {
    const file: unknown = JSON.parse(contents);
    if (!file || typeof file !== 'object' || !('format' in file) || file.format !== 'tabi'
      || !('version' in file) || file.version !== 1 || !('data' in file)
      || !file.data || typeof file.data !== 'object') throw new Error();
    const data = file.data as Record<string, unknown>;
    for (const table of names) {
      const rows = data[table];
      const columns = tables[table];
      if (!Array.isArray(rows) || !rows.every((row: unknown) => Array.isArray(row)
        && row.length === columns.length && columns.every((column, index) => validate(column, row[index])))) {
        throw new Error();
      }
    }
    const createdAt = 'createdAt' in file ? backupDate(file.createdAt) : undefined;
    const records = data as Backup['data'];
    const featuredIponId = 'featuredIponId' in file ? file.featuredIponId : undefined;
    if (featuredIponId !== undefined && (typeof featuredIponId !== 'number' || !Number.isSafeInteger(featuredIponId)
      || !records.set_asides.some(([id, , kind]) => featuredIponId === id && kind === 'goal'))) throw new Error();
    return { format: 'tabi', version: 1, createdAt, featuredIponId, data: records };
  } catch {
    throw new Error('Choose a valid Tabi backup file.');
  }
}

export async function exportBackup(toFolder: boolean) {
  const db = await getDatabase();
  const data = {} as Backup['data'];
  let featuredIponId: number | undefined;
  await db.withExclusiveTransactionAsync(async (tx) => {
    for (const table of names) {
      const columns = tables[table];
      const rows = await tx.getAllAsync<Record<string, Value>>(`SELECT ${columns.join(', ')} FROM ${table}`);
      data[table] = rows.map((row) => columns.map((column) => row[column]));
    }
    featuredIponId = (await tx.getFirstAsync<{ id: number }>('SELECT goal_id AS id FROM featured_ipon'))?.id;
  });
  const createdAt = Date.now();
  const name = `tabi-backup-${createdAt}.json`;
  if (!toFolder && !await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
  const file = toFolder
    ? (await Directory.pickDirectoryAsync()).createFile(name, 'application/json')
    : new File(Paths.cache, name);
  file.write(JSON.stringify({ format: 'tabi', version: 1, createdAt, featuredIponId, data } satisfies Backup));
  if (!toFolder) await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save Tabi backup' });
}

export async function chooseBackup() {
  const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
  if (result.canceled) return null;
  const [asset] = result.assets;
  const file = new File(asset.uri);
  if (file.size > 20 * 1024 * 1024) throw new Error('This backup file is too large.');
  const backup = parseBackup(await file.text());
  const previousTimestamp = /^tabi-backup-(\d+)\.json$/.exec(asset.name)?.[1];
  return { ...backup, createdAt: backup.createdAt ?? backupDate(Number(previousTimestamp)) };
}

export async function restoreBackup(backup: Backup) {
  const db = await getDatabase();
  try {
    await db.withExclusiveTransactionAsync(async (tx) => {
      await tx.runAsync('DELETE FROM featured_ipon');
      for (const table of [...names].reverse()) await tx.runAsync(`DELETE FROM ${table}`);
      await tx.runAsync('DELETE FROM fare_plans');
      for (const table of names) {
        const columns = tables[table];
        const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`;
        const statement = await tx.prepareAsync(sql);
        try {
          for (const row of backup.data[table]) await statement.executeAsync(row);
        } finally {
          await statement.finalizeAsync();
        }
      }
      if (backup.featuredIponId !== undefined) {
        await tx.runAsync('INSERT INTO featured_ipon (id, goal_id) VALUES (1, ?)', backup.featuredIponId);
      }
      const invalidLink = await tx.getFirstAsync('PRAGMA foreign_key_check');
      const refs = await tx.getAllAsync<{ kind: string }>('SELECT kind FROM lunches UNION SELECT kind FROM quick_add_presets');
      const invalidCategory = refs.some(({ kind }) => !expenseKinds.some((valid) => kind === valid)
        && !backup.data.custom_categories.some(([id]) => kind === `custom:${id}`));
      const missingPeriod = await tx.getFirstAsync(`
        SELECT 1 FROM lunches WHERE period_id IS NULL
        UNION ALL SELECT 1 FROM fare_payments WHERE period_id IS NULL LIMIT 1
      `);
      if (invalidLink || invalidCategory || missingPeriod) throw new Error('This backup has incomplete records.');
    });
  } catch {
    throw new Error('Couldn’t restore this backup. Check the file and try again.');
  }
}
