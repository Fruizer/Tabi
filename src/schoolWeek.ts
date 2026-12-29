import { shiftDate, type SchoolException } from './planning';

export type FareSchedule = {
  fareCents: number;
  onsiteDays: number[];
  dayFares: Partial<Record<number, number>>;
};

export type CampusOverride = 'keep' | 'release';

export const schoolDays = [
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
];

export function localDateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function schoolDayIndex(date: Date) {
  return (date.getDay() + 6) % 7;
}

export function fareForDay(schedule: FareSchedule, day: number) {
  return schedule.dayFares[day] ?? schedule.fareCents;
}

export function plannedFare(date: Date, schedule: FareSchedule | null, exceptions: SchoolException[]) {
  const exception = exceptions.find((entry) => entry.dateKey === localDateKey(date));
  if (exception?.mode === 'release') return 0;
  if (exception?.mode === 'extra') return exception.fareCents ?? 0;
  const weekday = schoolDayIndex(date);
  return schedule?.onsiteDays.includes(weekday) ? fareForDay(schedule, weekday) : 0;
}

export function fareReserve(
  date: Date, schedule: FareSchedule | null, farePaidToday: number, exceptions: SchoolException[],
) {
  let reservedLater = 0;
  for (let offset = 1; offset < 7 - schoolDayIndex(date); offset++) {
    reservedLater += plannedFare(shiftDate(date, offset), schedule, exceptions);
  }
  const reservedToday = Math.max(0, plannedFare(date, schedule, exceptions) - farePaidToday);
  return { reserved: reservedToday + reservedLater, reservedToday };
}

export function previewPurchase(balance: number, reserved: number, price: number, setAside = 0) {
  const balanceAfter = balance - price;
  const freeAfter = balanceAfter - reserved - setAside;
  return { balanceAfter, freeAfter, fareShortfall: reserved > 0 ? Math.max(0, reserved - balanceAfter) : 0 };
}
