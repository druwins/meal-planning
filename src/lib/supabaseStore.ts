import { supabase } from './supabase';
import type {
  Household,
  HouseholdMember,
  MealDraft,
  MealEntry,
  MealMode,
  MealSlot,
} from '../types/meal';

interface MealEntryRow {
  id: string;
  household_id: string;
  meal_date: string;
  slot: MealSlot;
  mode: MealMode;
  title: string;
  source_entry_id: string | null;
  assigned_to: string | null;
  notes: string | null;
  recipe_url: string | null;
  updated_at: string;
}

interface HouseholdRow {
  id: string;
  name: string;
  invite_code: string;
}

interface MemberRow {
  user_id: string;
  display_name: string;
  role: 'owner' | 'member';
}

export function mapMealRow(row: MealEntryRow): MealEntry {
  return {
    id: row.id,
    householdId: row.household_id,
    mealDate: row.meal_date,
    slot: row.slot,
    mode: row.mode,
    title: row.title,
    sourceEntryId: row.source_entry_id,
    assignedTo: row.assigned_to,
    notes: row.notes,
    recipeUrl: row.recipe_url,
    updatedAt: row.updated_at,
  };
}

function mapHouseholdRow(row: HouseholdRow): Household {
  return {
    id: row.id,
    name: row.name,
    inviteCode: row.invite_code,
  };
}

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  return supabase;
}

export async function fetchUserHousehold(userId: string): Promise<{
  household: Household | null;
  members: HouseholdMember[];
}> {
  const client = requireClient();

  const { data: membership, error: memberError } = await client
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle();

  if (memberError) throw memberError;
  if (!membership) return { household: null, members: [] };

  const [hhRes, rosterRes] = await Promise.all([
    client
      .from('households')
      .select('id, name, invite_code')
      .eq('id', membership.household_id)
      .single(),
    client
      .from('household_members')
      .select('user_id, display_name, role')
      .eq('household_id', membership.household_id)
      .order('joined_at', { ascending: true }),
  ]);

  if (hhRes.error) throw hhRes.error;
  if (rosterRes.error) throw rosterRes.error;

  return {
    household: mapHouseholdRow(hhRes.data as HouseholdRow),
    members: ((rosterRes.data ?? []) as MemberRow[]).map((m) => ({
      userId: m.user_id,
      displayName: m.display_name,
      role: m.role,
    })),
  };
}

export async function createHousehold(name: string, displayName: string): Promise<Household> {
  const client = requireClient();
  const { data, error } = await client.rpc('create_household', {
    p_name: name,
    p_display_name: displayName,
  });
  if (error) throw error;
  return mapHouseholdRow(data as HouseholdRow);
}

export async function joinHouseholdByCode(
  inviteCode: string,
  displayName: string,
): Promise<Household> {
  const client = requireClient();
  const { data, error } = await client.rpc('join_household_by_code', {
    p_invite_code: inviteCode,
    p_display_name: displayName,
  });
  if (error) throw error;
  return mapHouseholdRow(data as HouseholdRow);
}

export async function fetchMealEntriesRange(
  householdId: string,
  fromIso: string,
  toIso: string,
): Promise<MealEntry[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('meal_entries')
    .select('*')
    .eq('household_id', householdId)
    .gte('meal_date', fromIso)
    .lte('meal_date', toIso)
    .order('meal_date', { ascending: true });

  if (error) throw error;
  return ((data ?? []) as MealEntryRow[]).map(mapMealRow);
}

export async function upsertSupabaseMeal(
  householdId: string,
  userId: string,
  draft: MealDraft,
): Promise<MealEntry[]> {
  const client = requireClient();

  const payload = {
    household_id: householdId,
    meal_date: draft.mealDate,
    slot: draft.slot,
    mode: draft.mode,
    title: draft.title.trim(),
    source_entry_id: draft.mode === 'leftovers' ? draft.sourceEntryId : null,
    assigned_to: draft.assignedTo?.trim() || null,
    notes: draft.notes?.trim() || null,
    recipe_url: draft.recipeUrl?.trim() || null,
    updated_by: userId,
  };

  const { data: savedRow, error } = await client
    .from('meal_entries')
    .upsert(payload, { onConflict: 'household_id,meal_date,slot' })
    .select('*')
    .single();

  if (error) throw error;
  const saved = mapMealRow(savedRow as MealEntryRow);
  const updated: MealEntry[] = [saved];

  // Propagate title updates to linked leftovers (or unlink if no longer a cook entry)
  if (saved.mode === 'cook') {
    await client
      .from('meal_entries')
      .update({ title: saved.title, updated_by: userId })
      .eq('household_id', householdId)
      .eq('source_entry_id', saved.id);
  } else {
    await client
      .from('meal_entries')
      .update({ source_entry_id: null, updated_by: userId })
      .eq('household_id', householdId)
      .eq('source_entry_id', saved.id);
  }

  // Optionally create/update the linked leftover slot
  if (saved.mode === 'cook' && draft.autoLeftoverTarget) {
    const target = draft.autoLeftoverTarget;
    if (!(target.mealDate === saved.mealDate && target.slot === saved.slot)) {
      const { data: leftoverRow, error: leftoverError } = await client
        .from('meal_entries')
        .upsert(
          {
            household_id: householdId,
            meal_date: target.mealDate,
            slot: target.slot,
            mode: 'leftovers',
            title: saved.title,
            source_entry_id: saved.id,
            assigned_to: null,
            recipe_url: null,
            updated_by: userId,
          },
          { onConflict: 'household_id,meal_date,slot' },
        )
        .select('*')
        .single();

      if (leftoverError) throw leftoverError;
      updated.push(mapMealRow(leftoverRow as MealEntryRow));
    }
  }

  return updated;
}

export async function deleteSupabaseMeal(
  householdId: string,
  entryId: string,
  alsoDeleteLinkedLeftovers = false,
): Promise<void> {
  const client = requireClient();

  if (alsoDeleteLinkedLeftovers) {
    const { error: linkedErr } = await client
      .from('meal_entries')
      .delete()
      .eq('household_id', householdId)
      .eq('source_entry_id', entryId);
    if (linkedErr) throw linkedErr;
  }

  const { error } = await client
    .from('meal_entries')
    .delete()
    .eq('household_id', householdId)
    .eq('id', entryId);

  if (error) throw error;
}

export async function swapSupabaseDaySlots(householdId: string, mealDate: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.rpc('swap_day_slots', {
    p_household_id: householdId,
    p_meal_date: mealDate,
  });
  if (error) throw error;
}
