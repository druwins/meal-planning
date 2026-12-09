import { getWeekStartIso, shiftDays, todayIso } from './dates';
import type { Household, HouseholdMember, MealDraft, MealEntry } from '../types/meal';

const STORAGE_KEY = 'cookonce.local.v1';

interface LocalState {
  household: Household;
  members: HouseholdMember[];
  entries: MealEntry[];
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createSampleEntries(anchorIso: string = todayIso()): MealEntry[] {
  const weekStart = getWeekStartIso(anchorIso, 'monday');
  const now = new Date().toISOString();
  const hhId = 'local-household';

  const mon = weekStart;
  const tue = shiftDays(weekStart, 1);
  const wed = shiftDays(weekStart, 2);
  const thu = shiftDays(weekStart, 3);
  const fri = shiftDays(weekStart, 4);
  const sat = shiftDays(weekStart, 5);
  const sun = shiftDays(weekStart, 6);

  const monDinnerId = makeId();
  const tueDinnerId = makeId();
  const wedLunchId = makeId();
  const thuDinnerId = makeId();
  const satDinnerId = makeId();

  return [
    {
      id: makeId(),
      householdId: hhId,
      mealDate: mon,
      slot: 'lunch',
      mode: 'leftovers',
      title: 'Sunday Roast Chicken',
      sourceEntryId: null,
      assignedTo: null,
      notes: 'Quick wrap with greens',
      recipeUrl: null,
      updatedAt: now,
    },
    {
      id: monDinnerId,
      householdId: hhId,
      mealDate: mon,
      slot: 'dinner',
      mode: 'cook',
      title: 'Sheet-Pan Chicken Fajitas',
      sourceEntryId: null,
      assignedTo: 'Me',
      notes: 'Make extra peppers & onions for Tuesday lunch bowls',
      recipeUrl: null,
      updatedAt: now,
    },
    {
      id: makeId(),
      householdId: hhId,
      mealDate: tue,
      slot: 'lunch',
      mode: 'leftovers',
      title: 'Sheet-Pan Chicken Fajitas',
      sourceEntryId: monDinnerId,
      assignedTo: null,
      notes: null,
      recipeUrl: null,
      updatedAt: now,
    },
    {
      id: tueDinnerId,
      householdId: hhId,
      mealDate: tue,
      slot: 'dinner',
      mode: 'cook',
      title: 'Creamy Tomato Tortellini',
      sourceEntryId: null,
      assignedTo: 'Wife',
      notes: 'Add baby spinach at the end',
      recipeUrl: null,
      updatedAt: now,
    },
    {
      id: wedLunchId,
      householdId: hhId,
      mealDate: wed,
      slot: 'lunch',
      mode: 'cook',
      title: 'Crispy Sesame Tofu Bowls',
      sourceEntryId: null,
      assignedTo: 'Me',
      notes: 'Cooking at lunch so dinner is effortless',
      recipeUrl: null,
      updatedAt: now,
    },
    {
      id: makeId(),
      householdId: hhId,
      mealDate: wed,
      slot: 'dinner',
      mode: 'leftovers',
      title: 'Crispy Sesame Tofu Bowls',
      sourceEntryId: wedLunchId,
      assignedTo: null,
      notes: null,
      recipeUrl: null,
      updatedAt: now,
    },
    {
      id: makeId(),
      householdId: hhId,
      mealDate: thu,
      slot: 'lunch',
      mode: 'leftovers',
      title: 'Creamy Tomato Tortellini',
      sourceEntryId: tueDinnerId,
      assignedTo: null,
      notes: null,
      recipeUrl: null,
      updatedAt: now,
    },
    {
      id: thuDinnerId,
      householdId: hhId,
      mealDate: thu,
      slot: 'dinner',
      mode: 'cook',
      title: 'Lemon Herb Salmon & Rice',
      sourceEntryId: null,
      assignedTo: 'Together',
      notes: 'Roast broccoli on the second sheet',
      recipeUrl: null,
      updatedAt: now,
    },
    {
      id: makeId(),
      householdId: hhId,
      mealDate: fri,
      slot: 'lunch',
      mode: 'leftovers',
      title: 'Lemon Herb Salmon & Rice',
      sourceEntryId: thuDinnerId,
      assignedTo: null,
      notes: null,
      recipeUrl: null,
      updatedAt: now,
    },
    {
      id: makeId(),
      householdId: hhId,
      mealDate: fri,
      slot: 'dinner',
      mode: 'out',
      title: 'Friday Pizza Night',
      sourceEntryId: null,
      assignedTo: 'Together',
      notes: 'No cooking tonight!',
      recipeUrl: null,
      updatedAt: now,
    },
    {
      id: satDinnerId,
      householdId: hhId,
      mealDate: sat,
      slot: 'dinner',
      mode: 'cook',
      title: 'Slow-Simmered Turkey Chili',
      sourceEntryId: null,
      assignedTo: 'Me',
      notes: 'Big pot — covers Sunday lunch too',
      recipeUrl: null,
      updatedAt: now,
    },
    {
      id: makeId(),
      householdId: hhId,
      mealDate: sun,
      slot: 'lunch',
      mode: 'leftovers',
      title: 'Slow-Simmered Turkey Chili',
      sourceEntryId: satDinnerId,
      assignedTo: null,
      notes: null,
      recipeUrl: null,
      updatedAt: now,
    },
  ];
}

function createInitialState(): LocalState {
  return {
    household: {
      id: 'local-household',
      name: 'Our Kitchen',
      inviteCode: 'LOCAL1',
    },
    members: [
      { userId: 'local-1', displayName: 'Me', role: 'owner' },
      { userId: 'local-2', displayName: 'Wife', role: 'member' },
    ],
    entries: createSampleEntries(),
  };
}

export function loadLocalState(): LocalState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState();
      saveLocalState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<LocalState>;
    if (!parsed || !Array.isArray(parsed.entries) || !parsed.household) {
      const initial = createInitialState();
      saveLocalState(initial);
      return initial;
    }
    return {
      household: parsed.household,
      members: Array.isArray(parsed.members) ? parsed.members : createInitialState().members,
      entries: parsed.entries,
    };
  } catch {
    return createInitialState();
  }
}

export function saveLocalState(state: LocalState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function applyUpsertMeal(
  entries: MealEntry[],
  householdId: string,
  draft: MealDraft,
): MealEntry[] {
  const now = new Date().toISOString();
  const next = entries.map((e) => ({ ...e }));

  const existingIndex = next.findIndex(
    (e) => e.mealDate === draft.mealDate && e.slot === draft.slot,
  );

  const primaryId = existingIndex >= 0 ? next[existingIndex].id : makeId();
  const primaryEntry: MealEntry = {
    id: primaryId,
    householdId,
    mealDate: draft.mealDate,
    slot: draft.slot,
    mode: draft.mode,
    title: draft.title.trim(),
    sourceEntryId: draft.mode === 'leftovers' ? draft.sourceEntryId : null,
    assignedTo: draft.assignedTo?.trim() || null,
    notes: draft.notes?.trim() || null,
    recipeUrl: draft.recipeUrl?.trim() || null,
    updatedAt: now,
  };

  if (existingIndex >= 0) {
    next[existingIndex] = primaryEntry;
  } else {
    next.push(primaryEntry);
  }

  // Keep cached titles on linked leftovers in sync when a cooked meal is renamed
  if (primaryEntry.mode === 'cook') {
    for (let i = 0; i < next.length; i++) {
      if (next[i].sourceEntryId === primaryEntry.id) {
        next[i] = { ...next[i], title: primaryEntry.title, updatedAt: now };
      }
    }
  } else {
    // If a cooked meal was changed to leftovers or takeout, unlink any dependents
    for (let i = 0; i < next.length; i++) {
      if (next[i].sourceEntryId === primaryEntry.id) {
        next[i] = { ...next[i], sourceEntryId: null, updatedAt: now };
      }
    }
  }

  // Auto-fill linked leftover slot when requested for a cooked meal
  if (primaryEntry.mode === 'cook' && draft.autoLeftoverTarget) {
    const target = draft.autoLeftoverTarget;
    const isSameSlot =
      target.mealDate === primaryEntry.mealDate && target.slot === primaryEntry.slot;
    if (!isSameSlot) {
      const targetIdx = next.findIndex(
        (e) => e.mealDate === target.mealDate && e.slot === target.slot,
      );
      const leftoverEntry: MealEntry = {
        id: targetIdx >= 0 ? next[targetIdx].id : makeId(),
        householdId,
        mealDate: target.mealDate,
        slot: target.slot,
        mode: 'leftovers',
        title: primaryEntry.title,
        sourceEntryId: primaryEntry.id,
        assignedTo: null,
        notes:
          targetIdx >= 0 && next[targetIdx].mode === 'leftovers' ? next[targetIdx].notes : null,
        recipeUrl: null,
        updatedAt: now,
      };
      if (targetIdx >= 0) {
        next[targetIdx] = leftoverEntry;
      } else {
        next.push(leftoverEntry);
      }
    }
  }

  return next;
}

export function applyDeleteMeal(
  entries: MealEntry[],
  entryId: string,
  alsoDeleteLinkedLeftovers = false,
): MealEntry[] {
  const deleted = entries.find((e) => e.id === entryId);
  if (!deleted) return entries;

  return entries
    .filter((e) => {
      if (e.id === entryId) return false;
      if (alsoDeleteLinkedLeftovers && e.sourceEntryId === entryId) return false;
      return true;
    })
    .map((e) => {
      if (e.sourceEntryId === entryId) {
        return {
          ...e,
          sourceEntryId: null,
          title: e.title || deleted.title,
        };
      }
      return e;
    });
}

export function applySwapDaySlots(entries: MealEntry[], mealDate: string): MealEntry[] {
  const now = new Date().toISOString();
  return entries.map((entry) => {
    if (entry.mealDate !== mealDate) return entry;
    return {
      ...entry,
      slot: entry.slot === 'lunch' ? 'dinner' : 'lunch',
      updatedAt: now,
    };
  });
}
