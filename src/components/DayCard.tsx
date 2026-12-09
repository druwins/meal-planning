import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  ExternalLink,
  Flame,
  Link2,
  Plus,
  Repeat2,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { formatDayHeader, formatSlotShort, formatSourceOrigin } from '../lib/dates';
import {
  findLinkedLeftovers,
  getCandidateCookSources,
  getDaySummary,
  resolveEntryDisplay,
} from '../lib/planning';
import type { MealDraft, MealEntry, MealSlot } from '../types/meal';

interface DayCardProps {
  mealDate: string;
  isToday: boolean;
  entries: MealEntry[];
  entriesById: Map<string, MealEntry>;
  onEditSlot: (mealDate: string, slot: MealSlot, entry: MealEntry | null) => void;
  onQuickSave: (draft: MealDraft) => Promise<void>;
  onSwapDay: (mealDate: string) => Promise<void>;
}

function getCadenceBadge(status: ReturnType<typeof getDaySummary>['status'], cookCount: number) {
  switch (status) {
    case 'on-target':
      return {
        label: '1 cook',
        icon: CheckCircle2,
        style: {
          backgroundColor: 'var(--leftover-bg)',
          color: 'var(--leftover)',
          borderColor: 'var(--leftover-border)',
        },
      };
    case 'double-cook':
      return {
        label: `${cookCount} cooks`,
        icon: AlertTriangle,
        style: {
          backgroundColor: 'var(--warn-bg)',
          color: 'var(--warn)',
          borderColor: 'var(--warn-border)',
        },
      };
    case 'no-cook':
      return {
        label: 'No cooking',
        icon: Sparkles,
        style: {
          backgroundColor: 'var(--bg-subtle)',
          color: 'var(--ink-muted)',
          borderColor: 'var(--border)',
        },
      };
    default:
      return null;
  }
}

export function DayCard({
  mealDate,
  isToday,
  entries,
  entriesById,
  onEditSlot,
  onQuickSave,
  onSwapDay,
}: DayCardProps) {
  const header = formatDayHeader(mealDate);
  const summary = getDaySummary(mealDate, entries);
  const cadence = getCadenceBadge(summary.status, summary.cookCount);
  const hasAnyMeal = Boolean(summary.lunch || summary.dinner);

  const renderSlot = (slot: MealSlot, entry: MealEntry | null) => {
    const slotLabel = formatSlotShort(slot);

    if (!entry) {
      const topCandidate = getCandidateCookSources(mealDate, slot, entries, 2)[0] ?? null;

      return (
        <div
          key={slot}
          className="rounded-xl border border-dashed p-3 transition-colors"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'color-mix(in srgb, var(--bg-subtle) 45%, transparent)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              {slotLabel}
            </span>
            <button
              type="button"
              onClick={() => onEditSlot(mealDate, slot, null)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--ink)',
                border: '1px solid var(--border)',
              }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Plan {slotLabel}
            </button>
          </div>

          {topCandidate && (
            <button
              type="button"
              onClick={() =>
                void onQuickSave({
                  mealDate,
                  slot,
                  mode: 'leftovers',
                  title: topCandidate.entry.title,
                  sourceEntryId: topCandidate.entry.id,
                  assignedTo: null,
                  notes: null,
                  recipeUrl: null,
                })
              }
              className="mt-2.5 flex w-full items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--leftover-bg)',
                borderColor: 'var(--leftover-border)',
                color: 'var(--leftover)',
              }}
            >
              <Repeat2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                1-tap leftovers: <strong>{topCandidate.entry.title}</strong>
              </span>
            </button>
          )}
        </div>
      );
    }

    const display = resolveEntryDisplay(entry, entriesById);
    const linkedChildren = entry.mode === 'cook' ? findLinkedLeftovers(entry.id, entries) : [];

    const palette =
      entry.mode === 'cook'
        ? {
            accent: 'var(--cook)',
            bg: 'var(--cook-bg)',
            border: 'var(--cook-border)',
            modeLabel: 'Cook',
            Icon: Flame,
          }
        : entry.mode === 'leftovers'
          ? {
              accent: 'var(--leftover)',
              bg: 'var(--leftover-bg)',
              border: 'var(--leftover-border)',
              modeLabel: 'Leftovers',
              Icon: Repeat2,
            }
          : {
              accent: 'var(--out)',
              bg: 'var(--out-bg)',
              border: 'var(--out-border)',
              modeLabel: 'Takeout / Easy',
              Icon: ShoppingBag,
            };

    const ModeIcon = palette.Icon;
    const origin =
      display.linkedSource !== null
        ? formatSourceOrigin(display.linkedSource.mealDate, display.linkedSource.slot, mealDate)
        : null;

    return (
      <div
        key={slot}
        className="group relative rounded-xl border p-3 transition-shadow hover:shadow-sm"
        style={{
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderLeftWidth: '4px',
          borderLeftColor: palette.accent,
        }}
      >
        <button
          type="button"
          onClick={() => onEditSlot(mealDate, slot, entry)}
          className="block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span
                className="text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--ink-muted)' }}
              >
                {slotLabel}
              </span>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: palette.accent,
                }}
              >
                <ModeIcon className="h-3 w-3" aria-hidden="true" />
                {palette.modeLabel}
              </span>
            </div>

            {entry.assignedTo && (
              <span
                className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--ink-muted)',
                  border: '1px solid var(--border)',
                }}
              >
                {entry.assignedTo}
              </span>
            )}
          </div>

          <p className="mt-1.5 text-[15px] font-semibold leading-snug">{display.title}</p>

          {origin && (
            <p
              className="mt-1 inline-flex items-center gap-1 text-xs font-medium"
              style={{ color: 'var(--leftover)' }}
            >
              <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                From {origin.originLabel} · {origin.ageLabel}
              </span>
            </p>
          )}

          {entry.mode === 'leftovers' && !origin && (
            <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
              Fridge / freezer leftovers
            </p>
          )}

          {linkedChildren.length > 0 && (
            <p
              className="mt-1 inline-flex items-center gap-1 text-xs font-medium"
              style={{ color: 'var(--leftover)' }}
            >
              <Repeat2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                Covers{' '}
                {linkedChildren
                  .map((child) => {
                    const childHeader = formatDayHeader(child.mealDate);
                    const childSlot = formatSlotShort(child.slot);
                    return child.mealDate === mealDate
                      ? `same-day ${childSlot}`
                      : `${childHeader.weekdayShort} ${childSlot}`;
                  })
                  .join(', ')}
              </span>
            </p>
          )}

          {entry.notes && (
            <p
              className="mt-1.5 line-clamp-2 text-xs leading-relaxed"
              style={{ color: 'var(--ink-muted)' }}
            >
              {entry.notes}
            </p>
          )}
        </button>

        {entry.recipeUrl && (
          <a
            href={entry.recipeUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium underline underline-offset-2 hover:opacity-80"
            style={{ color: palette.accent }}
          >
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
            Open recipe
          </a>
        )}
      </div>
    );
  };

  return (
    <article
      className="flex flex-col rounded-2xl border p-4 shadow-xs transition-colors"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: isToday ? 'var(--cook)' : 'var(--border)',
        boxShadow: isToday ? '0 0 0 1px var(--cook)' : undefined,
      }}
    >
      <header className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 className="font-display text-lg font-bold leading-none">{header.weekdayShort}</h2>
          <span className="text-sm" style={{ color: 'var(--ink-muted)' }}>
            {header.monthDay}
          </span>
          {isToday && (
            <span
              className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--cook)',
                color: '#ffffff',
              }}
            >
              Today
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {cadence && (
            <span
              className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold"
              style={cadence.style}
              title={
                summary.status === 'double-cook'
                  ? 'Two cooked meals planned on this day'
                  : summary.status === 'on-target'
                    ? 'On target: 1 cooked meal today'
                    : 'No cooking planned today'
              }
            >
              <cadence.icon className="h-3 w-3" aria-hidden="true" />
              {cadence.label}
            </span>
          )}

          {hasAnyMeal && (
            <button
              type="button"
              onClick={() => void onSwapDay(mealDate)}
              title="Swap Lunch and Dinner"
              aria-label={`Swap Lunch and Dinner for ${header.weekdayLong}`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors hover:opacity-80"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--ink-muted)',
              }}
            >
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-2.5">
        {renderSlot('lunch', summary.lunch)}
        {renderSlot('dinner', summary.dinner)}
      </div>
    </article>
  );
}
