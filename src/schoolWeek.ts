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

export function fareReserve(
  date: Date, schedule: FareSchedule | null, farePaidToday: number, campusOverride: CampusOverride | null,
) {
  if (!schedule) {
    return { reserved: 0, reservedToday: 0 };
  }

  const today = schoolDayIndex(date);
  const reservedLater = schedule.onsiteDays.reduce((total, day) =>
    day > today ? total + fareForDay(schedule, day) : total, 0);
  const reservedToday = schedule.onsiteDays.includes(today) && campusOverride !== 'release'
    ? Math.max(0, fareForDay(schedule, today) - farePaidToday)
    : 0;
  return { reserved: reservedToday + reservedLater, reservedToday };
}

export function previewPurchase(balance: number, reserved: number, price: number) {
  const balanceAfter = balance - price;
  const freeAfter = balanceAfter - reserved;
  return { balanceAfter, freeAfter, fareShortfall: reserved > 0 ? Math.max(0, -freeAfter) : 0 };
}
