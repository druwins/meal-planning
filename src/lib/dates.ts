import type { MealSlot } from '../types/meal';

type TemporalNamespace = typeof import('temporal-polyfill').Temporal;

declare global {
  // eslint-disable-next-line no-var
  var Temporal: TemporalNamespace | undefined;
}

let temporalReadyPromise: Promise<TemporalNamespace> | null = null;

/**
 * Ensures `globalThis.Temporal` is available, conditionally loading
 * `temporal-polyfill` only in runtimes without native Temporal support.
 */
export function ensureTemporal(): Promise<TemporalNamespace> {
  if (typeof globalThis.Temporal !== 'undefined') {
    return Promise.resolve(globalThis.Temporal);
  }
  if (!temporalReadyPromise) {
    temporalReadyPromise = import('temporal-polyfill').then((mod) => {
      globalThis.Temporal = mod.Temporal;
      return mod.Temporal;
    });
  }
  return temporalReadyPromise;
}

function getTemporal(): TemporalNamespace {
  if (typeof globalThis.Temporal === 'undefined') {
    throw new Error('Temporal is not initialized. Call ensureTemporal() before app render.');
  }
  return globalThis.Temporal;
}

export function todayIso(): string {
  return getTemporal().Now.plainDateISO().toString();
}

export function parsePlainDate(iso: string) {
  return getTemporal().PlainDate.from(iso);
}

export function shiftDays(iso: string, days: number): string {
  const date = parsePlainDate(iso);
  return (days >= 0 ? date.add({ days }) : date.subtract({ days: Math.abs(days) })).toString();
}

export function daysBetween(fromIso: string, toIso: string): number {
  const from = parsePlainDate(fromIso);
  const to = parsePlainDate(toIso);
  return from.until(to, { largestUnit: 'days' }).days;
}

/**
 * Returns the ISO date string (YYYY-MM-DD) for the start of the week containing `anchorIso`.
 * Defaults to Monday-start weeks (ISO 8601).
 */
export function getWeekStartIso(
  anchorIso: string,
  weekStartsOn: 'monday' | 'sunday' = 'monday',
): string {
  const date = parsePlainDate(anchorIso);
  // Temporal.PlainDate.dayOfWeek: 1 = Monday ... 7 = Sunday
  const offset = weekStartsOn === 'monday' ? date.dayOfWeek - 1 : date.dayOfWeek % 7;
  return offset === 0 ? date.toString() : date.subtract({ days: offset }).toString();
}

export function getWeekDates(weekStartIso: string): string[] {
  const start = parsePlainDate(weekStartIso);
  return Array.from({ length: 7 }, (_, idx) => start.add({ days: idx }).toString());
}

export function formatDayHeader(iso: string): {
  weekdayShort: string;
  weekdayLong: string;
  monthShort: string;
  dayNumber: string;
  monthDay: string;
} {
  const date = parsePlainDate(iso);
  return {
    weekdayShort: date.toLocaleString(undefined, { weekday: 'short' }),
    weekdayLong: date.toLocaleString(undefined, { weekday: 'long' }),
    monthShort: date.toLocaleString(undefined, { month: 'short' }),
    dayNumber: String(date.day),
    monthDay: date.toLocaleString(undefined, { month: 'short', day: 'numeric' }),
  };
}

export function formatWeekRange(weekStartIso: string): string {
  const start = parsePlainDate(weekStartIso);
  const end = start.add({ days: 6 });

  const startMonth = start.toLocaleString(undefined, { month: 'short' });
  const endMonth = end.toLocaleString(undefined, { month: 'short' });

  if (start.year !== end.year) {
    return `${startMonth} ${start.day}, ${start.year} – ${endMonth} ${end.day}, ${end.year}`;
  }
  if (start.month === end.month) {
    return `${startMonth} ${start.day} – ${end.day}, ${end.year}`;
  }
  return `${startMonth} ${start.day} – ${endMonth} ${end.day}, ${end.year}`;
}

export function formatSlotShort(slot: MealSlot): string {
  return slot === 'lunch' ? 'Lunch' : 'Dinner';
}

export function formatSourceOrigin(
  sourceDateIso: string,
  sourceSlot: MealSlot,
  targetDateIso: string,
): { originLabel: string; ageLabel: string } {
  const diff = daysBetween(sourceDateIso, targetDateIso);
  const { weekdayShort } = formatDayHeader(sourceDateIso);
  const slotLabel = formatSlotShort(sourceSlot);

  let ageLabel: string;
  if (diff === 0) {
    ageLabel = 'Same day';
  } else if (diff === 1) {
    ageLabel = 'Next day';
  } else if (diff > 1) {
    ageLabel = `${diff} days later`;
  } else {
    ageLabel = `${Math.abs(diff)}d earlier`;
  }

  return {
    originLabel: `${weekdayShort} ${slotLabel}`,
    ageLabel,
  };
}
