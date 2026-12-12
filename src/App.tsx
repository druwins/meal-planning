import { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Flame,
  Repeat2,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { DayCard } from './components/DayCard';
import { HouseholdDialog } from './components/HouseholdDialog';
import { HouseholdOnboarding } from './components/HouseholdOnboarding';
import { MealEditorDialog } from './components/MealEditorDialog';
import { PrivacyDialog } from './components/PrivacyDialog';
import { SiteFooter } from './components/SiteFooter';
import { useMealPlanner } from './hooks/useMealPlanner';
import { formatWeekRange, getWeekDates, getWeekStartIso, todayIso } from './lib/dates';
import { getWeekSummary } from './lib/planning';
import type { MealEntry, MealSlot } from './types/meal';

interface EditingSlotState {
  mealDate: string;
  slot: MealSlot;
  entry: MealEntry | null;
}

function getInitialJoinCode(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  return (params.get('join') ?? '').trim().toUpperCase();
}

export function App() {
  const planner = useMealPlanner();
  const [editingSlot, setEditingSlot] = useState<EditingSlotState | null>(null);
  const [householdDialogOpen, setHouseholdDialogOpen] = useState(false);
  const [privacyDialogOpen, setPrivacyDialogOpen] = useState(false);

  const today = todayIso();
  const currentWeekStart = getWeekStartIso(today, 'monday');
  const isCurrentWeek = planner.weekStartIso === currentWeekStart;

  const weekDates = useMemo(() => getWeekDates(planner.weekStartIso), [planner.weekStartIso]);
  const weekRangeLabel = useMemo(
    () => formatWeekRange(planner.weekStartIso),
    [planner.weekStartIso],
  );

  const entriesById = useMemo(() => {
    const map = new Map<string, MealEntry>();
    for (const entry of planner.entries) {
      map.set(entry.id, entry);
    }
    return map;
  }, [planner.entries]);

  const weekSummary = useMemo(
    () => getWeekSummary(weekDates, planner.entries),
    [weekDates, planner.entries],
  );

  const privacyDialog = (
    <PrivacyDialog
      open={privacyDialogOpen}
      syncMode={planner.syncMode}
      onClose={() => setPrivacyDialogOpen(false)}
    />
  );

  // Supabase Auth loading state
  if (planner.authLoading) {
    return (
      <div className="flex min-h-dvh flex-col">
        <main className="flex flex-1 items-center justify-center px-5 py-10">
          <div className="text-center">
            <div
              className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl text-white"
              style={{ backgroundColor: 'var(--cook)' }}
            >
              <Flame className="h-6 w-6 animate-pulse" aria-hidden="true" />
            </div>
            <p className="text-sm font-medium" style={{ color: 'var(--ink-muted)' }}>
              Opening your kitchen…
            </p>
          </div>
        </main>
        <SiteFooter onOpenPrivacy={() => setPrivacyDialogOpen(true)} />
        {privacyDialog}
      </div>
    );
  }

  // Supabase sign-in screen
  if (planner.syncMode === 'supabase' && !planner.user) {
    return (
      <div className="flex min-h-dvh flex-col">
        <AuthScreen onSignIn={planner.signIn} onSignUp={planner.signUp} />
        <SiteFooter onOpenPrivacy={() => setPrivacyDialogOpen(true)} />
        {privacyDialog}
      </div>
    );
  }

  // Supabase household onboarding screen
  if (planner.syncMode === 'supabase' && !planner.household) {
    return (
      <div className="flex min-h-dvh flex-col">
        <HouseholdOnboarding
          initialJoinCode={getInitialJoinCode()}
          userEmail={planner.user?.email ?? null}
          onCreateHousehold={planner.createHousehold}
          onJoinHousehold={planner.joinHousehold}
          onSignOut={planner.signOut}
        />
        <SiteFooter onOpenPrivacy={() => setPrivacyDialogOpen(true)} />
        {privacyDialog}
      </div>
    );
  }

  const syncBadge =
    planner.syncMode === 'supabase'
      ? planner.liveStatus === 'live'
        ? { dot: 'var(--leftover)', label: 'Live sync' }
        : { dot: 'var(--warn)', label: 'Connecting…' }
      : { dot: 'var(--cook)', label: 'Local mode' };

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Sticky App Header */}
      <header
        className="sticky top-0 z-20 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-page) 88%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand & Kitchen Button */}
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs"
              style={{ backgroundColor: 'var(--cook)' }}
            >
              <Flame className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-xl font-bold leading-none">CookOnce</h1>
                <button
                  type="button"
                  onClick={() => setHouseholdDialogOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-opacity hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--ink)',
                  }}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: syncBadge.dot }}
                    aria-hidden="true"
                  />
                  <span>{planner.household?.name ?? 'Our Kitchen'}</span>
                  <span className="hidden opacity-65 sm:inline">· {syncBadge.label}</span>
                </button>
              </div>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                One cooked meal a day + linked leftovers
              </p>
            </div>
          </div>

          {/* Week Navigator & Share */}
          <div className="flex items-center gap-2">
            <nav
              aria-label="Week navigation"
              className="flex items-center rounded-xl border p-0.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border)',
              }}
            >
              <button
                type="button"
                onClick={planner.goToPreviousWeek}
                aria-label="Previous week"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <span className="inline-flex items-center gap-1.5 px-2.5 text-xs font-semibold sm:text-sm">
                <Calendar
                  className="hidden h-3.5 w-3.5 sm:inline"
                  style={{ color: 'var(--ink-muted)' }}
                  aria-hidden="true"
                />
                {weekRangeLabel}
              </span>

              <button
                type="button"
                onClick={planner.goToNextWeek}
                aria-label="Next week"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>

            {!isCurrentWeek && (
              <button
                type="button"
                onClick={planner.goToCurrentWeek}
                className="rounded-xl border px-3 py-2 text-xs font-semibold transition-opacity hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border)',
                }}
              >
                Today
              </button>
            )}

            <button
              type="button"
              onClick={() => setHouseholdDialogOpen(true)}
              aria-label="Kitchen and partner sharing settings"
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-opacity hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border)',
              }}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">
                {planner.syncMode === 'supabase' ? 'Share' : 'Sync'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-10 sm:px-6">
        {planner.errorMessage && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm"
            style={{
              backgroundColor: 'var(--error-bg)',
              borderColor: 'var(--error)',
              color: 'var(--error)',
            }}
          >
            <span>{planner.errorMessage}</span>
            <button
              type="button"
              onClick={planner.clearError}
              aria-label="Dismiss error"
              className="rounded-lg p-1 hover:opacity-75"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Weekly Rhythm Summary Strip */}
        <section
          aria-label="Weekly cooking rhythm"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--cook-bg)',
                borderColor: 'var(--cook-border)',
                color: 'var(--cook)',
              }}
            >
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              {weekSummary.totalCooks} {weekSummary.totalCooks === 1 ? 'cook' : 'cooks'}
            </span>

            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--leftover-bg)',
                borderColor: 'var(--leftover-border)',
                color: 'var(--leftover)',
              }}
            >
              <Repeat2 className="h-3.5 w-3.5" aria-hidden="true" />
              {weekSummary.totalLeftovers} leftover{' '}
              {weekSummary.totalLeftovers === 1 ? 'meal' : 'meals'}
            </span>

            {weekSummary.totalOut > 0 && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--out-bg)',
                  borderColor: 'var(--out-border)',
                  color: 'var(--out)',
                }}
              >
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                {weekSummary.totalOut} takeout/easy
              </span>
            )}

            <span className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
              {weekSummary.onTargetDays}/7 cook-once days
              {weekSummary.openSlots > 0 ? ` · ${weekSummary.openSlots} open` : ' · Week full!'}
            </span>
          </div>

          <p
            className="inline-flex items-center gap-1.5 text-xs"
            style={{ color: 'var(--ink-muted)' }}
          >
            <Coffee className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Lunch &amp; Dinner · Breakfast played by ear</span>
          </p>
        </section>

        {/* 7-Day Planner Grid */}
        <section
          aria-label="Weekly meal schedule"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {weekDates.map((mealDate) => (
            <DayCard
              key={mealDate}
              mealDate={mealDate}
              isToday={mealDate === today}
              entries={planner.entries}
              entriesById={entriesById}
              onEditSlot={(date, slot, entry) => setEditingSlot({ mealDate: date, slot, entry })}
              onQuickSave={planner.saveMeal}
              onSwapDay={planner.swapDay}
            />
          ))}
        </section>
      </main>

      {/* Meal Editor Modal (<dialog>) */}
      <MealEditorDialog
        open={editingSlot !== null}
        mealDate={editingSlot?.mealDate ?? today}
        slot={editingSlot?.slot ?? 'dinner'}
        existingEntry={editingSlot?.entry ?? null}
        allEntries={planner.entries}
        members={planner.members}
        onClose={() => setEditingSlot(null)}
        onSave={planner.saveMeal}
        onDelete={planner.deleteMeal}
      />

      {/* Household & Sharing Modal (<dialog>) */}
      <HouseholdDialog
        open={householdDialogOpen}
        syncMode={planner.syncMode}
        liveStatus={planner.liveStatus}
        household={planner.household}
        members={planner.members}
        userEmail={planner.user?.email ?? null}
        onClose={() => setHouseholdDialogOpen(false)}
        onSignOut={planner.signOut}
        onResetLocalDemo={planner.resetLocalDemo}
        onClearLocalWeek={planner.clearLocalWeek}
      />
      <SiteFooter onOpenPrivacy={() => setPrivacyDialogOpen(true)} />

      {/* Privacy & Data Notice Modal (<dialog>) */}
      {privacyDialog}
    </div>
  );
}

export default App;
