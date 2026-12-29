export const expenseLabels = {
  lunch: 'Lunch',
  pamasahe: 'Pamasahe',
  snacks: 'Snacks',
  printing: 'Printing',
  load: 'Load',
  ambagan: 'Ambagan',
  other: 'Other',
};

export type BuiltInCategory = keyof typeof expenseLabels;
export type ExpenseKind = BuiltInCategory | `custom:${number}`;
export type Category = { kind: ExpenseKind; name: string };
export const expenseKinds = Object.keys(expenseLabels) as BuiltInCategory[];
export const builtInCategories: Category[] = expenseKinds.map((kind) => ({ kind, name: expenseLabels[kind] }));

export function expenseShortcuts(
  categories: Category[], frequent: ExpenseKind[], usualAmounts: Partial<Record<ExpenseKind, number>>,
) {
  const presets = categories.filter(({ kind }) => usualAmounts[kind] !== undefined);
  const byKind = new Map(categories.map((category) => [category.kind, category]));
  const ordered = new Set([...frequent, ...presets.map(({ kind }) => kind), ...byKind.keys()]);
  return [...ordered].flatMap((kind) => byKind.get(kind) ?? []).slice(0, 3);
}

export function categoryName(kind: ExpenseKind, customName?: string | null) {
  return customName ?? expenseLabels[kind as BuiltInCategory] ?? 'Custom expense';
}
