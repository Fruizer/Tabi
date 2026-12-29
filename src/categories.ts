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

export function categoryName(kind: ExpenseKind, customName?: string | null) {
  return customName ?? expenseLabels[kind as BuiltInCategory] ?? 'Custom expense';
}
