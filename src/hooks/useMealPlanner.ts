import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getWeekStartIso, shiftDays, todayIso } from '../lib/dates';
import {
  applyDeleteMeal,
  applySwapDaySlots,
  applyUpsertMeal,
  createSampleEntries,
  loadLocalState,
  saveLocalState,
} from '../lib/localStore';
import { isSupabaseConfigured, supabase, SUPABASE_SCHEMA } from '../lib/supabase';
import {
  createHousehold as createSupabaseHousehold,
  deleteSupabaseMeal,
  fetchMealEntriesRange,
  fetchUserHousehold,
  joinHouseholdByCode as joinSupabaseHousehold,
  swapSupabaseDaySlots,
  upsertSupabaseMeal,
} from '../lib/supabaseStore';
import type { Household, HouseholdMember, MealDraft, MealEntry, SyncMode } from '../types/meal';

export type LiveStatus = 'local' | 'connecting' | 'live' | 'offline';

export interface MealPlannerState {
  syncMode: SyncMode;
  liveStatus: LiveStatus;
  user: User | null;
  authLoading: boolean;
  household: Household | null;
  members: HouseholdMember[];
  entries: MealEntry[];
  weekStartIso: string;
  loadingEntries: boolean;
  errorMessage: string | null;
  clearError: () => void;
  setWeekStartIso: (nextWeekStart: string) => void;
  goToPreviousWeek: () => void;
  goToNextWeek: () => void;
  goToCurrentWeek: () => void;
  saveMeal: (draft: MealDraft) => Promise<void>;
  deleteMeal: (entryId: string, alsoDeleteLinkedLeftovers?: boolean) => Promise<void>;
  swapDay: (mealDate: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  createHousehold: (name: string, displayName: string) => Promise<void>;
  joinHousehold: (inviteCode: string, displayName: string) => Promise<void>;
  resetLocalDemo: () => void;
  clearLocalWeek: () => void;
}

export function useMealPlanner(): MealPlannerState {
  const syncMode: SyncMode = isSupabaseConfigured ? 'supabase' : 'local';

  const [weekStartIso, setWeekStartIso] = useState<string>(() =>
    getWeekStartIso(todayIso(), 'monday'),
  );
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(syncMode === 'supabase');
  const [household, setHousehold] = useState<Household | null>(null);
  const [members, setMembers] = useState<HouseholdMember[]>([]);
  const [entries, setEntries] = useState<MealEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState<boolean>(false);
  const [liveStatus, setLiveStatus] = useState<LiveStatus>(
    syncMode === 'supabase' ? 'connecting' : 'local',
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const weekStartRef = useRef(weekStartIso);
  weekStartRef.current = weekStartIso;

  // Initialize Local Mode state once
  useEffect(() => {
    if (syncMode !== 'local') return;
    const local = loadLocalState();
    setHousehold(local.household);
    setMembers(local.members);
    setEntries(local.entries);
    setLiveStatus('local');
    setAuthLoading(false);
  }, [syncMode]);

  // Persist Local Mode changes
  const persistLocal = useCallback(
    (nextEntries: MealEntry[], nextHousehold?: Household, nextMembers?: HouseholdMember[]) => {
      const hh = nextHousehold ?? household;
      if (!hh) return;
      saveLocalState({
        household: hh,
        members: nextMembers ?? members,
        entries: nextEntries,
      });
    },
    [household, members],
  );

  // Supabase Auth listener
  useEffect(() => {
    if (syncMode !== 'supabase' || !supabase) return;
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setUser(data.session?.user ?? null);
        setAuthLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMessage(err instanceof Error ? err.message : 'Unable to check sign-in status.');
        setAuthLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [syncMode]);

  // Load Supabase household whenever user changes
  const refreshHousehold = useCallback(async (userId: string) => {
    try {
      const result = await fetchUserHousehold(userId);
      setHousehold(result.household);
      setMembers(result.members);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load household.');
    }
  }, []);

  useEffect(() => {
    if (syncMode !== 'supabase') return;
    if (!user) {
      setHousehold(null);
      setMembers([]);
      setEntries([]);
      setLiveStatus('offline');
      return;
    }
    void refreshHousehold(user.id);
  }, [syncMode, user, refreshHousehold]);

  // Fetch meal entries for the visible week + buffer days (for cross-week leftovers & recent ideas)
  const refreshSupabaseEntries = useCallback(async (hhId: string, anchorWeekStart: string) => {
    setLoadingEntries(true);
    try {
      const fromIso = shiftDays(anchorWeekStart, -21);
      const toIso = shiftDays(anchorWeekStart, 14);
      const rows = await fetchMealEntriesRange(hhId, fromIso, toIso);
      setEntries(rows);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load meals.');
    } finally {
      setLoadingEntries(false);
    }
  }, []);

  useEffect(() => {
    if (syncMode !== 'supabase' || !household) return;
    void refreshSupabaseEntries(household.id, weekStartIso);
  }, [syncMode, household, weekStartIso, refreshSupabaseEntries]);

  // Supabase Realtime sync for shared partner edits
  useEffect(() => {
    if (syncMode !== 'supabase' || !supabase || !household) return;
    setLiveStatus('connecting');

    const channel = supabase
      .channel(`household-${household.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: SUPABASE_SCHEMA,
          table: 'meal_entries',
          filter: `household_id=eq.${household.id}`,
        },
        () => {
          void refreshSupabaseEntries(household.id, weekStartRef.current);
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: SUPABASE_SCHEMA,
          table: 'household_members',
          filter: `household_id=eq.${household.id}`,
        },
        () => {
          if (user) void refreshHousehold(user.id);
        },
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setLiveStatus('live');
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setLiveStatus('offline');
      });

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [syncMode, household, user, refreshSupabaseEntries, refreshHousehold]);

  const goToPreviousWeek = useCallback(() => {
    setWeekStartIso((prev) => shiftDays(prev, -7));
  }, []);

  const goToNextWeek = useCallback(() => {
    setWeekStartIso((prev) => shiftDays(prev, 7));
  }, []);

  const goToCurrentWeek = useCallback(() => {
    setWeekStartIso(getWeekStartIso(todayIso(), 'monday'));
  }, []);

  const saveMeal = useCallback(
    async (draft: MealDraft) => {
      if (!household) return;
      setErrorMessage(null);

      if (syncMode === 'local') {
        setEntries((prev) => {
          const next = applyUpsertMeal(prev, household.id, draft);
          persistLocal(next);
          return next;
        });
        return;
      }

      if (!user) return;
      // Optimistic local update
      setEntries((prev) => applyUpsertMeal(prev, household.id, draft));
      try {
        await upsertSupabaseMeal(household.id, user.id, draft);
        await refreshSupabaseEntries(household.id, weekStartRef.current);
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Could not save meal.');
        await refreshSupabaseEntries(household.id, weekStartRef.current);
      }
    },
    [household, syncMode, user, persistLocal, refreshSupabaseEntries],
  );

  const deleteMeal = useCallback(
    async (entryId: string, alsoDeleteLinkedLeftovers = false) => {
      if (!household) return;
      setErrorMessage(null);

      if (syncMode === 'local') {
        setEntries((prev) => {
          const next = applyDeleteMeal(prev, entryId, alsoDeleteLinkedLeftovers);
          persistLocal(next);
          return next;
        });
        return;
      }

      setEntries((prev) => applyDeleteMeal(prev, entryId, alsoDeleteLinkedLeftovers));
      try {
        await deleteSupabaseMeal(household.id, entryId, alsoDeleteLinkedLeftovers);
        await refreshSupabaseEntries(household.id, weekStartRef.current);
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Could not delete meal.');
        await refreshSupabaseEntries(household.id, weekStartRef.current);
      }
    },
    [household, syncMode, persistLocal, refreshSupabaseEntries],
  );

  const swapDay = useCallback(
    async (mealDate: string) => {
      if (!household) return;
      setErrorMessage(null);

      if (syncMode === 'local') {
        setEntries((prev) => {
          const next = applySwapDaySlots(prev, mealDate);
          persistLocal(next);
          return next;
        });
        return;
      }

      setEntries((prev) => applySwapDaySlots(prev, mealDate));
      try {
        await swapSupabaseDaySlots(household.id, mealDate);
        await refreshSupabaseEntries(household.id, weekStartRef.current);
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Could not swap meals.');
        await refreshSupabaseEntries(household.id, weekStartRef.current);
      }
    },
    [household, syncMode, persistLocal, refreshSupabaseEntries],
  );

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return;
    setErrorMessage(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabase) return { needsEmailConfirmation: false };
    setErrorMessage(null);
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    return { needsEmailConfirmation: !data.session };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    setErrorMessage(null);
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const createHousehold = useCallback(
    async (name: string, displayName: string) => {
      if (!user) return;
      setErrorMessage(null);
      const created = await createSupabaseHousehold(name, displayName);
      setHousehold(created);
      await refreshHousehold(user.id);
    },
    [user, refreshHousehold],
  );

  const joinHousehold = useCallback(
    async (inviteCode: string, displayName: string) => {
      if (!user) return;
      setErrorMessage(null);
      const joined = await joinSupabaseHousehold(inviteCode, displayName);
      setHousehold(joined);
      await refreshHousehold(user.id);
    },
    [user, refreshHousehold],
  );

  const resetLocalDemo = useCallback(() => {
    if (syncMode !== 'local' || !household) return;
    const sample = createSampleEntries(weekStartIso);
    setEntries(sample);
    persistLocal(sample);
  }, [syncMode, household, weekStartIso, persistLocal]);

  const clearLocalWeek = useCallback(() => {
    if (syncMode !== 'local' || !household) return;
    const start = weekStartIso;
    const end = shiftDays(weekStartIso, 6);
    setEntries((prev) => {
      const next = prev.filter((e) => e.mealDate < start || e.mealDate > end);
      persistLocal(next);
      return next;
    });
  }, [syncMode, household, weekStartIso, persistLocal]);

  return {
    syncMode,
    liveStatus,
    user,
    authLoading,
    household,
    members,
    entries,
    weekStartIso,
    loadingEntries,
    errorMessage,
    clearError: () => setErrorMessage(null),
    setWeekStartIso,
    goToPreviousWeek,
    goToNextWeek,
    goToCurrentWeek,
    saveMeal,
    deleteMeal,
    swapDay,
    signIn,
    signUp,
    signOut,
    createHousehold,
    joinHousehold,
    resetLocalDemo,
    clearLocalWeek,
  };
}
