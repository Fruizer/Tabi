export type Pocket = 'cash' | 'gcash';
export const pocketLabels = { cash: 'Cash', gcash: 'GCash' };

export type SetAsideKind = 'reserve' | 'goal';
export type SetAside = {
  id: number;
  kind: SetAsideKind;
  name: string;
  cents: number;
  targetCents: number | null;
};

export type SchoolException = {
  dateKey: string;
  mode: 'keep' | 'release' | 'extra';
  fareCents: number | null;
  reason: 'online' | 'canceled' | null;
};

export function dateFromKey(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}

export function shiftDate(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
}
