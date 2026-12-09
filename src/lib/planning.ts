import { daysBetween, formatDayHeader, shiftDays } from './dates';
import type { MealEntry, MealSlot, SlotAddress } from '../types/meal';

export type DayCadenceStatus = 'empty' | 'on-target' | 'no-cook' | 'double-cook';

export interface DaySummary {
  mealDate: string;
  lunch: MealEntry | null;
  dinner: MealEntry | null;
  cookCount: number;
  leftoverCount: number;
  outCount: number;
  status: DayCadenceStatus;
}

export interface WeekSummary {
  totalCooks: number;
  onTargetDays: number;
  doubleCookDays: number;
  totalLeftovers: number;
  linkedLeftovers: number;
  totalOut: number;
  openSlots: number;
}

export interface LeftoverSlotOption {
  mealDate: string;
  slot: MealSlot;
  label: string;
  existingEntry: MealEntry | null;
  isRecommended: boolean;
}

export interface CandidateCookSource {
  entry: MealEntry;
  daysAgo: number;
  originLabel: string;
}

export function slotKey(mealDate: string, slot: MealSlot): string {
  return `${mealDate}:${slot}`;
}

/**
 * Default Cook-Once leftover cadence:
 * - Cooking Lunch -> Leftovers for same-day Dinner
 * - Cooking Dinner -> Leftovers for next-day Lunch
 */
export function getDefaultLeftoverTarget(mealDate: string, slot: MealSlot): SlotAddress {
  if (slot === 'lunch') {
    return { mealDate, slot: 'dinner' };
  }
  return { mealDate: shiftDays(mealDate, 1), slot: 'lunch' };
}

/**
 * Returns the next 3 natural upcoming slots where leftovers from a cooked meal could go.
 */
export function getNextLeftoverSlotOptions(
  mealDate: string,
  slot: MealSlot,
  entries: MealEntry[],
): LeftoverSlotOption[] {
  const bySlot = new Map<string, MealEntry>();
  for (const entry of entries) {
    bySlot.set(slotKey(entry.mealDate, entry.slot), entry);
  }

  const slots: SlotAddress[] = [];
  let cursor = getDefaultLeftoverTarget(mealDate, slot);
  for (let i = 0; i < 3; i++) {
    slots.push(cursor);
    cursor = getDefaultLeftoverTarget(cursor.mealDate, cursor.slot);
  }

  return slots.map((addr, idx) => {
    const { weekdayShort } = formatDayHeader(addr.mealDate);
    const slotLabel = addr.slot === 'lunch' ? 'Lunch' : 'Dinner';
    const dayPrefix = addr.mealDate === mealDate ? 'Same-day' : weekdayShort;
    return {
      mealDate: addr.mealDate,
      slot: addr.slot,
      label: `${dayPrefix} ${slotLabel}`,
      existingEntry: bySlot.get(slotKey(addr.mealDate, addr.slot)) ?? null,
      isRecommended: idx === 0,
    };
  });
}

/**
 * Finds recently cooked meals (same-day earlier slot or up to 4 days before)
 * that can serve as the linked source for a leftovers slot.
 */
export function getCandidateCookSources(
  targetDate: string,
  targetSlot: MealSlot,
  entries: MealEntry[],
  maxDaysBack = 4,
): CandidateCookSource[] {
  const candidates: CandidateCookSource[] = [];

  for (const entry of entries) {
    if (entry.mode !== 'cook') continue;

    const diff = daysBetween(entry.mealDate, targetDate);
    if (diff < 0 || diff > maxDaysBack) continue;
    // Same-day lunch can feed same-day dinner, but dinner cannot feed same-day lunch
    if (diff === 0 && !(entry.slot === 'lunch' && targetSlot === 'dinner')) continue;

    const { weekdayShort } = formatDayHeader(entry.mealDate);
    const slotName = entry.slot === 'lunch' ? 'Lunch' : 'Dinner';
    candidates.push({
      entry,
      daysAgo: diff,
      originLabel: diff === 0 ? `Today ${slotName}` : `${weekdayShort} ${slotName}`,
    });
  }

  // Sort most recent first (smallest daysAgo, and dinner after lunch on same date)
  candidates.sort((a, b) => {
    if (a.daysAgo !== b.daysAgo) return a.daysAgo - b.daysAgo;
    if (a.entry.slot === b.entry.slot) return 0;
    return a.entry.slot === 'dinner' ? -1 : 1;
  });

  return candidates;
}

export function resolveEntryDisplay(
  entry: MealEntry,
  entriesById: Map<string, MealEntry>,
): {
  title: string;
  linkedSource: MealEntry | null;
  isLinked: boolean;
} {
  if (entry.mode === 'leftovers' && entry.sourceEntryId) {
    const source = entriesById.get(entry.sourceEntryId) ?? null;
    if (source) {
      return {
        title: source.title || entry.title || 'Leftovers',
        linkedSource: source,
        isLinked: true,
      };
    }
  }

  return {
    title: entry.title || (entry.mode === 'leftovers' ? 'Leftovers' : 'Untitled meal'),
    linkedSource: null,
    isLinked: false,
  };
}

export function getDaySummary(mealDate: string, entries: MealEntry[]): DaySummary {
  let lunch: MealEntry | null = null;
  let dinner: MealEntry | null = null;

  for (const entry of entries) {
    if (entry.mealDate !== mealDate) continue;
    if (entry.slot === 'lunch') lunch = entry;
    if (entry.slot === 'dinner') dinner = entry;
  }

  const dayEntries = [lunch, dinner].filter((e): e is MealEntry => e !== null);
  const cookCount = dayEntries.filter((e) => e.mode === 'cook').length;
  const leftoverCount = dayEntries.filter((e) => e.mode === 'leftovers').length;
  const outCount = dayEntries.filter((e) => e.mode === 'out').length;

  let status: DayCadenceStatus = 'empty';
  if (dayEntries.length > 0) {
    if (cookCount === 1) status = 'on-target';
    else if (cookCount >= 2) status = 'double-cook';
    else status = 'no-cook';
  }

  return {
    mealDate,
    lunch,
    dinner,
    cookCount,
    leftoverCount,
    outCount,
    status,
  };
}

export function getWeekSummary(weekDates: string[], entries: MealEntry[]): WeekSummary {
  const summaries = weekDates.map((d) => getDaySummary(d, entries));
  const dateSet = new Set(weekDates);
  const weekEntries = entries.filter((e) => dateSet.has(e.mealDate));

  return {
    totalCooks: summaries.reduce((acc, s) => acc + s.cookCount, 0),
    onTargetDays: summaries.filter((s) => s.status === 'on-target').length,
    doubleCookDays: summaries.filter((s) => s.status === 'double-cook').length,
    totalLeftovers: summaries.reduce((acc, s) => acc + s.leftoverCount, 0),
    linkedLeftovers: weekEntries.filter((e) => e.mode === 'leftovers' && e.sourceEntryId !== null)
      .length,
    totalOut: summaries.reduce((acc, s) => acc + s.outCount, 0),
    openSlots: weekDates.length * 2 - weekEntries.length,
  };
}

/**
 * Returns deduplicated recently cooked meal titles for 1-tap reuse.
 */
export function getRecentMealSuggestions(entries: MealEntry[], limit = 8): string[] {
  const sorted = [...entries]
    .filter((e) => e.mode === 'cook' && e.title.trim().length > 0)
    .sort((a, b) => b.mealDate.localeCompare(a.mealDate));

  const seen = new Set<string>();
  const suggestions: string[] = [];

  for (const entry of sorted) {
    const clean = entry.title.trim();
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    suggestions.push(clean);
    if (suggestions.length >= limit) break;
  }

  return suggestions;
}

export function findLinkedLeftovers(sourceEntryId: string, entries: MealEntry[]): MealEntry[] {
  return entries.filter((e) => e.mode === 'leftovers' && e.sourceEntryId === sourceEntryId);
}
