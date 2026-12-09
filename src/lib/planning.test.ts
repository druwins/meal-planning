import { beforeAll, describe, expect, it } from 'vite-plus/test';
import {
  daysBetween,
  ensureTemporal,
  formatSourceOrigin,
  formatWeekRange,
  getWeekDates,
  getWeekStartIso,
} from './dates';
import {
  getCandidateCookSources,
  getDaySummary,
  getDefaultLeftoverTarget,
  getRecentMealSuggestions,
  getWeekSummary,
  resolveEntryDisplay,
} from './planning';
import type { MealEntry } from '../types/meal';

function makeEntry(overrides: Partial<MealEntry>): MealEntry {
  return {
    id: overrides.id ?? 'entry-1',
    householdId: 'hh-1',
    mealDate: overrides.mealDate ?? '2026-12-07',
    slot: overrides.slot ?? 'dinner',
    mode: overrides.mode ?? 'cook',
    title: overrides.title ?? 'Chicken Fajitas',
    sourceEntryId: overrides.sourceEntryId ?? null,
    assignedTo: overrides.assignedTo ?? null,
    notes: overrides.notes ?? null,
    recipeUrl: overrides.recipeUrl ?? null,
    updatedAt: '2026-12-07T12:00:00.000Z',
  };
}

beforeAll(async () => {
  await ensureTemporal();
});

describe('Temporal date helpers', () => {
  it('computes Monday week start and 7 consecutive calendar dates', () => {
    // 2026-12-08 is a Tuesday
    const weekStart = getWeekStartIso('2026-12-08', 'monday');
    expect(weekStart).toBe('2026-12-07');

    const dates = getWeekDates(weekStart);
    expect(dates).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ]);
  });

  it('handles year boundaries cleanly without timezone drift', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(formatWeekRange('2026-12-28')).toContain('2026');
    expect(formatWeekRange('2026-12-28')).toContain('2027');
  });

  it('formats same-day and next-day leftover origin labels', () => {
    expect(formatSourceOrigin('2026-12-07', 'lunch', '2026-12-07').ageLabel).toBe('Same day');
    expect(formatSourceOrigin('2026-12-07', 'dinner', '2026-12-08').ageLabel).toBe('Next day');
    expect(formatSourceOrigin('2026-12-07', 'dinner', '2026-12-09').ageLabel).toBe('2 days later');
  });
});

describe('Cook-Once planning logic', () => {
  it('routes Lunch cooks to same-day Dinner leftovers and Dinner cooks to next-day Lunch', () => {
    expect(getDefaultLeftoverTarget('2026-12-08', 'lunch')).toEqual({
      mealDate: '2026-12-08',
      slot: 'dinner',
    });
    expect(getDefaultLeftoverTarget('2026-12-08', 'dinner')).toEqual({
      mealDate: '2026-12-09',
      slot: 'lunch',
    });
  });

  it('finds valid recent cooked meals as leftover sources', () => {
    const entries: MealEntry[] = [
      makeEntry({ id: 'mon-dinner', mealDate: '2026-12-07', slot: 'dinner', title: 'Fajitas' }),
      makeEntry({ id: 'tue-lunch', mealDate: '2026-12-08', slot: 'lunch', title: 'Tofu Bowls' }),
      makeEntry({ id: 'tue-dinner', mealDate: '2026-12-08', slot: 'dinner', title: 'Pasta' }),
      makeEntry({
        id: 'mon-out',
        mealDate: '2026-12-07',
        slot: 'lunch',
        mode: 'out',
        title: 'Burgers',
      }),
    ];

    // Tuesday Lunch can pull from Monday Dinner, NOT Tuesday Dinner or takeout
    const forTueLunch = getCandidateCookSources('2026-12-08', 'lunch', entries);
    expect(forTueLunch.map((c) => c.entry.id)).toEqual(['mon-dinner']);

    // Tuesday Dinner can pull from Tuesday Lunch (most recent) and Monday Dinner
    const forTueDinner = getCandidateCookSources('2026-12-08', 'dinner', entries);
    expect(forTueDinner.map((c) => c.entry.id)).toEqual(['tue-lunch', 'mon-dinner']);
  });

  it('tracks daily Cook-Once cadence accurately', () => {
    const entries: MealEntry[] = [
      makeEntry({ id: '1', mealDate: '2026-12-07', slot: 'lunch', mode: 'leftovers' }),
      makeEntry({ id: '2', mealDate: '2026-12-07', slot: 'dinner', mode: 'cook' }),
      makeEntry({ id: '3', mealDate: '2026-12-08', slot: 'lunch', mode: 'cook' }),
      makeEntry({ id: '4', mealDate: '2026-12-08', slot: 'dinner', mode: 'cook' }),
      makeEntry({ id: '5', mealDate: '2026-12-09', slot: 'dinner', mode: 'out' }),
    ];

    expect(getDaySummary('2026-12-07', entries).status).toBe('on-target');
    expect(getDaySummary('2026-12-08', entries).status).toBe('double-cook');
    expect(getDaySummary('2026-12-09', entries).status).toBe('no-cook');
    expect(getDaySummary('2026-12-10', entries).status).toBe('empty');

    const summary = getWeekSummary(getWeekDates('2026-12-07'), entries);
    expect(summary.totalCooks).toBe(3);
    expect(summary.onTargetDays).toBe(1);
    expect(summary.doubleCookDays).toBe(1);
    expect(summary.totalLeftovers).toBe(1);
    expect(summary.totalOut).toBe(1);
    expect(summary.openSlots).toBe(9);
  });

  it('resolves linked leftover titles from the source cooked meal', () => {
    const source = makeEntry({ id: 'cook-1', title: 'Updated Turkey Chili' });
    const leftover = makeEntry({
      id: 'left-1',
      mode: 'leftovers',
      title: 'Old Title',
      sourceEntryId: 'cook-1',
    });
    const byId = new Map([
      [source.id, source],
      [leftover.id, leftover],
    ]);

    const resolved = resolveEntryDisplay(leftover, byId);
    expect(resolved.isLinked).toBe(true);
    expect(resolved.title).toBe('Updated Turkey Chili');
  });

  it('returns deduplicated recent cooked meal suggestions', () => {
    const entries = [
      makeEntry({ id: '1', mealDate: '2026-12-01', title: 'Tacos' }),
      makeEntry({ id: '2', mealDate: '2026-12-05', title: 'tacos' }),
      makeEntry({ id: '3', mealDate: '2026-12-06', title: 'Salmon & Rice' }),
    ];
    expect(getRecentMealSuggestions(entries)).toEqual(['Salmon & Rice', 'tacos']);
  });
});
