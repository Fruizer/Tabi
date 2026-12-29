export type FareSchedule = {
  fareCents: number;
  onsiteDays: number[];
};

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

export function fareReserve(date: Date, schedule: FareSchedule | null, farePaidToday: number) {
  if (!schedule) {
    return { reserved: 0, reservedToday: 0 };
  }

  const today = (date.getDay() + 6) % 7;
  const futureOnsiteDays = schedule.onsiteDays.filter((day) => day > today).length;
  const reservedToday = schedule.onsiteDays.includes(today)
    ? Math.max(0, schedule.fareCents - farePaidToday)
    : 0;
  return { reserved: reservedToday + futureOnsiteDays * schedule.fareCents, reservedToday };
}
