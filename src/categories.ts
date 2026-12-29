export const expenseLabels = {
  lunch: 'Lunch',
  pamasahe: 'Pamasahe',
  snacks: 'Snacks',
  printing: 'Printing',
  load: 'Load',
  ambagan: 'Ambagan',
  other: 'Other',
};

export type ExpenseKind = keyof typeof expenseLabels;
export const expenseKinds = Object.keys(expenseLabels) as ExpenseKind[];
