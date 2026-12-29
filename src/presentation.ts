import type { Activity } from './ledger';

export const colors = {
  paper: '#F7F5ED',
  ink: '#21342B',
  muted: '#546359',
  green: '#254638',
  lime: '#E7EFAD',
  white: '#FFFEF8',
};

export const activityLabels = { lunch: 'Lunch', pamasahe: 'Pamasahe', baon: 'Extra baon' };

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
  return entry.kind === 'baon' ? `+${amount(entry.cents)}` : amount(-entry.cents);
}
