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

export function iponProgress(goal: SetAside) {
  const target = goal.targetCents ?? 0;
  return {
    target,
    remaining: Math.max(0, target - goal.cents),
    progress: target > 0 ? Math.min(1, goal.cents / target) : 0,
  };
}

export function displayedIponGoal(goals: readonly SetAside[], featuredId: number | null) {
  return goals.find(({ id }) => id === featuredId)
    ?? goals.find(({ cents, targetCents }) => targetCents !== null && cents < targetCents)
    ?? goals[0];
}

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
