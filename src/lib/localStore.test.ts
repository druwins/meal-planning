import { beforeAll, describe, expect, it } from 'vite-plus/test';
import { ensureTemporal } from './dates';
import { applyDeleteMeal, applySwapDaySlots, applyUpsertMeal } from './localStore';
import type { MealEntry } from '../types/meal';

beforeAll(async () => {
  await ensureTemporal();
});

describe('Local meal store operations', () => {
  it('creates a cooked meal and auto-fills its linked leftover slot', () => {
    const result = applyUpsertMeal([], 'hh-1', {
      mealDate: '2026-12-08',
      slot: 'dinner',
      mode: 'cook',
      title: 'Lemon Herb Salmon',
      sourceEntryId: null,
      assignedTo: 'Me',
      notes: 'Double the rice',
      recipeUrl: null,
      autoLeftoverTarget: { mealDate: '2026-12-09', slot: 'lunch' },
    });

    expect(result).toHaveLength(2);
    const cook = result.find((e) => e.mealDate === '2026-12-08' && e.slot === 'dinner');
    const leftover = result.find((e) => e.mealDate === '2026-12-09' && e.slot === 'lunch');

    expect(cook?.mode).toBe('cook');
    expect(leftover?.mode).toBe('leftovers');
    expect(leftover?.sourceEntryId).toBe(cook?.id);
    expect(leftover?.title).toBe('Lemon Herb Salmon');
  });

  it('propagates title updates from a cooked meal to linked leftovers', () => {
    const initial = applyUpsertMeal([], 'hh-1', {
      mealDate: '2026-12-08',
      slot: 'dinner',
      mode: 'cook',
      title: 'Bolognese',
      sourceEntryId: null,
      assignedTo: null,
      notes: null,
      recipeUrl: null,
      autoLeftoverTarget: { mealDate: '2026-12-09', slot: 'lunch' },
    });

    const renamed = applyUpsertMeal(initial, 'hh-1', {
      mealDate: '2026-12-08',
      slot: 'dinner',
      mode: 'cook',
      title: 'Turkey Chili',
      sourceEntryId: null,
      assignedTo: null,
      notes: null,
      recipeUrl: null,
    });

    const leftover = renamed.find((e) => e.mealDate === '2026-12-09' && e.slot === 'lunch');
    expect(leftover?.title).toBe('Turkey Chili');
  });

  it('preserves entry IDs and leftover links when swapping Lunch and Dinner', () => {
    const initial = applyUpsertMeal([], 'hh-1', {
      mealDate: '2026-12-08',
      slot: 'dinner',
      mode: 'cook',
      title: 'Fajitas',
      sourceEntryId: null,
      assignedTo: null,
      notes: null,
      recipeUrl: null,
      autoLeftoverTarget: { mealDate: '2026-12-09', slot: 'lunch' },
    });

    const cookBefore = initial.find((e) => e.mode === 'cook')!;
    const swapped = applySwapDaySlots(initial, '2026-12-08');
    const cookAfter = swapped.find((e) => e.id === cookBefore.id);
    const leftoverAfter = swapped.find((e) => e.mode === 'leftovers');

    expect(cookAfter?.slot).toBe('lunch');
    expect(leftoverAfter?.sourceEntryId).toBe(cookBefore.id);
  });

  it('can unlink or cascade-delete linked leftovers when deleting a cooked meal', () => {
    const initial: MealEntry[] = applyUpsertMeal([], 'hh-1', {
      mealDate: '2026-12-08',
      slot: 'dinner',
      mode: 'cook',
      title: 'Stir Fry',
      sourceEntryId: null,
      assignedTo: null,
      notes: null,
      recipeUrl: null,
      autoLeftoverTarget: { mealDate: '2026-12-09', slot: 'lunch' },
    });

    const cookId = initial.find((e) => e.mode === 'cook')!.id;

    const unlinked = applyDeleteMeal(initial, cookId, false);
    expect(unlinked).toHaveLength(1);
    expect(unlinked[0].sourceEntryId).toBeNull();
    expect(unlinked[0].title).toBe('Stir Fry');

    const cascaded = applyDeleteMeal(initial, cookId, true);
    expect(cascaded).toHaveLength(0);
  });
});
