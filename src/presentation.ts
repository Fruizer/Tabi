import type { Activity } from './ledger';
import { categoryName, expenseLabels } from './categories';
import { pocketLabels } from './planning';

export const colors = {
  paper: '#F7F5ED',
  ink: '#21342B',
  muted: '#546359',
  green: '#254638',
  lime: '#E7EFAD',
  white: '#FFFEF8',
};

export const activityLabels = { ...expenseLabels, baon: 'Extra baon', correction: 'Balance correction' };

export function activityLabel(entry: Activity) {
  if (entry.kind === 'transfer') return `${pocketLabels[entry.pocket]} → ${pocketLabels[entry.pocket === 'cash' ? 'gcash' : 'cash']}`;
  if (entry.kind === 'baon' || entry.kind === 'correction') return activityLabels[entry.kind];
  return categoryName(entry.kind, entry.categoryName);
}

export const activityDate = new Intl.DateTimeFormat('en-PH', {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
});

const wholePesos = new Intl.NumberFormat('en-PH', {
  style: 'currency', currency: 'PHP', maximumFractionDigits: 0,
});
const pesosAndCentavos = new Intl.NumberFormat('en-PH', {
  style: 'currency', currency: 'PHP',
});

export function amount(cents: number) {
  return (cents % 100 === 0 ? wholePesos : pesosAndCentavos).format(cents / 100);
}

export function parseAmount(draft: string) {
  const normalized = draft.trim().replace(',', '.');
  if (!/^(?:[0-9]{1,7}(?:\.[0-9]{0,2})?|\.[0-9]{1,2})$/.test(normalized)) {
    return null;
  }
  const [pesos, centavos = ''] = normalized.split('.');
  return Number(pesos) * 100 + Number(centavos.padEnd(2, '0'));
}

export function activityAmount(entry: Activity) {
  if (entry.kind === 'transfer') return amount(entry.cents);
  if (entry.kind === 'baon' || entry.kind === 'correction') {
    return entry.cents > 0 ? `+${amount(entry.cents)}` : amount(entry.cents);
  }
  return amount(-entry.cents);
}
