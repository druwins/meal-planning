export type MealSlot = 'lunch' | 'dinner';

export type MealMode = 'cook' | 'leftovers' | 'out';

export interface MealEntry {
  id: string;
  householdId: string;
  /** Location-agnostic calendar date in YYYY-MM-DD format */
  mealDate: string;
  slot: MealSlot;
  mode: MealMode;
  title: string;
  /** References the cooked meal entry when mode === 'leftovers' */
  sourceEntryId: string | null;
  /** Optional partner label (e.g., "Me", "Wife", "Together", or member display name) */
  assignedTo: string | null;
  notes: string | null;
  recipeUrl: string | null;
  updatedAt: string;
}

export interface SlotAddress {
  mealDate: string;
  slot: MealSlot;
}

export interface MealDraft {
  mealDate: string;
  slot: MealSlot;
  mode: MealMode;
  title: string;
  sourceEntryId: string | null;
  assignedTo: string | null;
  notes: string | null;
  recipeUrl: string | null;
  /** When saving a cooked meal, optionally create or update a linked leftover slot */
  autoLeftoverTarget?: SlotAddress | null;
}

export interface Household {
  id: string;
  name: string;
  inviteCode: string;
}

export interface HouseholdMember {
  userId: string;
  displayName: string;
  role: 'owner' | 'member';
}

export type SyncMode = 'local' | 'supabase';
