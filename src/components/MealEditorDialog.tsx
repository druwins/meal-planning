import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Flame, Link2, Repeat2, ShoppingBag, Trash2, X } from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import { formatDayHeader, formatSlotShort } from '../lib/dates';
import {
  findLinkedLeftovers,
  getCandidateCookSources,
  getNextLeftoverSlotOptions,
  getRecentMealSuggestions,
} from '../lib/planning';
import type {
  HouseholdMember,
  MealDraft,
  MealEntry,
  MealMode,
  MealSlot,
  SlotAddress,
} from '../types/meal';

interface MealEditorDialogProps {
  open: boolean;
  mealDate: string;
  slot: MealSlot;
  existingEntry: MealEntry | null;
  allEntries: MealEntry[];
  members: HouseholdMember[];
  onClose: () => void;
  onSave: (draft: MealDraft) => Promise<void>;
  onDelete: (entryId: string, alsoDeleteLinkedLeftovers: boolean) => Promise<void>;
}

const MODE_OPTIONS: Array<{
  mode: MealMode;
  label: string;
  description: string;
  Icon: typeof Flame;
  accent: string;
  bg: string;
  border: string;
}> = [
  {
    mode: 'cook',
    label: 'Cook',
    description: 'Fresh meal',
    Icon: Flame,
    accent: 'var(--cook)',
    bg: 'var(--cook-bg)',
    border: 'var(--cook-border)',
  },
  {
    mode: 'leftovers',
    label: 'Leftovers',
    description: 'Reheat & enjoy',
    Icon: Repeat2,
    accent: 'var(--leftover)',
    bg: 'var(--leftover-bg)',
    border: 'var(--leftover-border)',
  },
  {
    mode: 'out',
    label: 'Takeout / Easy',
    description: 'No cooking',
    Icon: ShoppingBag,
    accent: 'var(--out)',
    bg: 'var(--out-bg)',
    border: 'var(--out-border)',
  },
];

export function MealEditorDialog({
  open,
  mealDate,
  slot,
  existingEntry,
  allEntries,
  members,
  onClose,
  onSave,
  onDelete,
}: MealEditorDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const headingId = useId();

  useModalDialog(dialogRef, open, onClose);

  const leftoverOptions = useMemo(
    () => getNextLeftoverSlotOptions(mealDate, slot, allEntries),
    [mealDate, slot, allEntries],
  );

  const candidateSources = useMemo(
    () => getCandidateCookSources(mealDate, slot, allEntries),
    [mealDate, slot, allEntries],
  );

  const recentTitles = useMemo(() => getRecentMealSuggestions(allEntries, 8), [allEntries]);

  const linkedChildren = useMemo(
    () => (existingEntry?.mode === 'cook' ? findLinkedLeftovers(existingEntry.id, allEntries) : []),
    [existingEntry, allEntries],
  );

  const [mode, setMode] = useState<MealMode>('cook');
  const [title, setTitle] = useState('');
  const [sourceEntryId, setSourceEntryId] = useState<string | null>(null);
  const [assignedTo, setAssignedTo] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [recipeUrl, setRecipeUrl] = useState('');
  const [autoLeftoverKey, setAutoLeftoverKey] = useState<string>('none');
  const [alsoDeleteLinked, setAlsoDeleteLinked] = useState(true);
  const [saving, setSaving] = useState(false);

  // Reset form state whenever the dialog opens for a slot
  useEffect(() => {
    if (!open) return;

    if (existingEntry) {
      setMode(existingEntry.mode);
      setTitle(existingEntry.title);
      setSourceEntryId(existingEntry.sourceEntryId);
      setAssignedTo(existingEntry.assignedTo ?? '');
      setNotes(existingEntry.notes ?? '');
      setRecipeUrl(existingEntry.recipeUrl ?? '');
      setAutoLeftoverKey('none');
      setAlsoDeleteLinked(true);
    } else {
      // Smart default: if lunch has a recent cooked dinner from yesterday, make switching easy,
      // while defaulting Dinner to Cook (or Lunch to Leftovers if yesterday's dinner is right there!)
      const hasYesterdayCook = candidateSources.some((c) => c.daysAgo <= 1);
      const defaultMode: MealMode = slot === 'lunch' && hasYesterdayCook ? 'leftovers' : 'cook';
      setMode(defaultMode);

      if (defaultMode === 'leftovers' && candidateSources[0]) {
        setSourceEntryId(candidateSources[0].entry.id);
        setTitle(candidateSources[0].entry.title);
      } else {
        setSourceEntryId(null);
        setTitle('');
      }

      setAssignedTo('');
      setNotes('');
      setRecipeUrl('');

      // Pre-select the natural next leftover slot when it's empty!
      const recommended = leftoverOptions[0];
      if (recommended && !recommended.existingEntry) {
        setAutoLeftoverKey(`${recommended.mealDate}:${recommended.slot}`);
      } else {
        setAutoLeftoverKey('none');
      }
    }

    // Focus the meal title input slightly after showModal opens
    requestAnimationFrame(() => {
      titleInputRef.current?.focus();
    });
  }, [open, existingEntry, mealDate, slot, candidateSources, leftoverOptions]);

  const partnerOptions = useMemo(() => {
    const names = members.map((m) => m.displayName).filter(Boolean);
    const unique = Array.from(new Set([...names, 'Together']));
    return unique.length > 0 ? unique : ['Me', 'Wife', 'Together'];
  }, [members]);

  const header = formatDayHeader(mealDate);
  const slotLabel = formatSlotShort(slot);

  const handleSelectSource = (entry: MealEntry) => {
    setSourceEntryId(entry.id);
    setTitle(entry.title);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanedTitle = title.trim();
    if (!cleanedTitle) return;

    let autoLeftoverTarget: SlotAddress | null = null;
    if (mode === 'cook' && autoLeftoverKey !== 'none') {
      const [targetDate, targetSlot] = autoLeftoverKey.split(':') as [string, MealSlot];
      if (targetDate && (targetSlot === 'lunch' || targetSlot === 'dinner')) {
        autoLeftoverTarget = { mealDate: targetDate, slot: targetSlot };
      }
    }

    setSaving(true);
    try {
      await onSave({
        mealDate,
        slot,
        mode,
        title: cleanedTitle,
        sourceEntryId: mode === 'leftovers' ? sourceEntryId : null,
        assignedTo: assignedTo.trim() || null,
        notes: notes.trim() || null,
        recipeUrl: mode === 'cook' ? recipeUrl.trim() || null : null,
        autoLeftoverTarget,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!existingEntry) return;
    setSaving(true);
    try {
      await onDelete(existingEntry.id, linkedChildren.length > 0 ? alsoDeleteLinked : false);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div>
            <p
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              {header.weekdayLong}, {header.monthDay}
            </p>
            <h1 id={headingId} className="font-display text-xl font-bold">
              {existingEntry ? `Edit ${slotLabel}` : `Plan ${slotLabel}`}
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close meal editor"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border transition-opacity hover:opacity-80"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--ink)',
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
        >
          {/* 3-way Meal Mode Picker */}
          <fieldset>
            <legend
              className="mb-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              Meal type
            </legend>
            <div className="grid grid-cols-3 gap-2">
              {MODE_OPTIONS.map((opt) => {
                const selected = mode === opt.mode;
                const Icon = opt.Icon;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setMode(opt.mode);
                      if (opt.mode !== 'leftovers') {
                        setSourceEntryId(null);
                      } else if (!sourceEntryId && candidateSources[0] && !title.trim()) {
                        setSourceEntryId(candidateSources[0].entry.id);
                        setTitle(candidateSources[0].entry.title);
                      }
                    }}
                    className="flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-center transition-all"
                    style={{
                      backgroundColor: selected ? opt.bg : 'var(--bg-subtle)',
                      borderColor: selected ? opt.accent : 'var(--border)',
                      color: selected ? opt.accent : 'var(--ink)',
                      boxShadow: selected ? `0 0 0 1px ${opt.accent}` : undefined,
                    }}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span className="text-xs font-semibold leading-tight">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Leftover Source Picker (when mode === 'leftovers') */}
          {mode === 'leftovers' && candidateSources.length > 0 && (
            <div>
              <p
                className="mb-2 text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--ink-muted)' }}
              >
                Link to a recently cooked meal
              </p>
              <div className="space-y-1.5">
                {candidateSources.map(({ entry, originLabel }) => {
                  const isSelected = sourceEntryId === entry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => handleSelectSource(entry)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors"
                      style={{
                        backgroundColor: isSelected ? 'var(--leftover-bg)' : 'var(--bg-subtle)',
                        borderColor: isSelected ? 'var(--leftover)' : 'var(--border)',
                        color: isSelected ? 'var(--leftover)' : 'var(--ink)',
                      }}
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{entry.title}</span>
                      </span>
                      <span className="shrink-0 text-xs opacity-80">{originLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Meal Title Input */}
          <div>
            <label htmlFor="meal-title" className="mb-1.5 block text-sm font-semibold">
              {mode === 'cook'
                ? 'What are you cooking?'
                : mode === 'leftovers'
                  ? 'Leftovers from'
                  : 'What are you having?'}
            </label>
            <input
              ref={titleInputRef}
              id="meal-title"
              name="mealTitle"
              type="text"
              required
              enterKeyHint="done"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (mode === 'leftovers' && sourceEntryId) {
                  // Unlink if user manually types a completely different dish
                  const linked = candidateSources.find((c) => c.entry.id === sourceEntryId);
                  if (linked && e.target.value.trim() !== linked.entry.title) {
                    setSourceEntryId(null);
                  }
                }
              }}
              placeholder={
                mode === 'cook'
                  ? 'e.g., Chicken Tikka Masala, Sheet-Pan Fajitas'
                  : mode === 'leftovers'
                    ? 'e.g., Sunday Chili, Freezer Lasagna'
                    : 'e.g., Friday Pizza Night, Sandwiches'
              }
              className="field-input w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--cook)]"
              style={{
                backgroundColor: 'var(--bg-page)',
                borderColor: 'var(--border-strong)',
                color: 'var(--ink)',
              }}
            />
            <div className="field-error">Please enter a meal name.</div>

            {/* Quick reuse chips from recent cooked meals */}
            {mode === 'cook' && recentTitles.length > 0 && (
              <div className="mt-2">
                <p className="mb-1.5 text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
                  Quick pick from recent meals
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {recentTitles.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => setTitle(suggestion)}
                      className="rounded-full border px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-80"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--border)',
                        color: 'var(--ink)',
                      }}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Auto-fill Leftovers section (Cook mode) */}
          {mode === 'cook' && (
            <div
              className="rounded-xl border p-3.5"
              style={{
                backgroundColor: 'var(--leftover-bg)',
                borderColor: 'var(--leftover-border)',
              }}
            >
              <div className="flex items-center gap-1.5">
                <Repeat2
                  className="h-4 w-4"
                  style={{ color: 'var(--leftover)' }}
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold" style={{ color: 'var(--leftover)' }}>
                  Plan leftovers from this meal
                </span>
              </div>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                {linkedChildren.length > 0
                  ? 'Already linked to leftovers — pick another slot to add an extra leftover meal.'
                  : 'Cook once, eat twice: auto-fill an upcoming slot with linked leftovers.'}
              </p>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setAutoLeftoverKey('none')}
                  className="rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors"
                  style={{
                    backgroundColor:
                      autoLeftoverKey === 'none' ? 'var(--bg-surface)' : 'transparent',
                    borderColor:
                      autoLeftoverKey === 'none' ? 'var(--leftover)' : 'var(--leftover-border)',
                    color: 'var(--ink)',
                  }}
                >
                  {linkedChildren.length > 0 ? 'Keep existing' : 'No leftovers'}
                </button>
                {leftoverOptions.map((opt) => {
                  const key = `${opt.mealDate}:${opt.slot}`;
                  const selected = autoLeftoverKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setAutoLeftoverKey(key)}
                      className="rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors"
                      style={{
                        backgroundColor: selected ? 'var(--leftover)' : 'var(--bg-surface)',
                        borderColor: selected ? 'var(--leftover)' : 'var(--leftover-border)',
                        color: selected ? '#ffffff' : 'var(--ink)',
                      }}
                    >
                      {opt.label}
                      {opt.existingEntry ? ' (replace)' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Who's cooking / handling this meal */}
          {mode !== 'leftovers' && (
            <div>
              <span
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--ink-muted)' }}
              >
                Who&apos;s on point? (optional)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {partnerOptions.map((person) => {
                  const selected = assignedTo === person;
                  return (
                    <button
                      key={person}
                      type="button"
                      onClick={() => setAssignedTo(selected ? '' : person)}
                      className="rounded-full border px-3 py-1 text-xs font-medium transition-colors"
                      style={{
                        backgroundColor: selected ? 'var(--ink)' : 'var(--bg-subtle)',
                        borderColor: selected ? 'var(--ink)' : 'var(--border)',
                        color: selected ? 'var(--bg-page)' : 'var(--ink)',
                      }}
                    >
                      {person}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Notes */}
          <div>
            <label
              htmlFor="meal-notes"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--ink-muted)' }}
            >
              Notes (optional)
            </label>
            <textarea
              id="meal-notes"
              name="mealNotes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                mode === 'cook'
                  ? 'e.g., Thaw chicken in the morning, make double rice'
                  : 'e.g., Add fresh avocado or side salad'
              }
              className="w-full resize-none rounded-xl border px-3.5 py-2 text-sm outline-none focus:border-[var(--cook)]"
              style={{
                backgroundColor: 'var(--bg-page)',
                borderColor: 'var(--border-strong)',
                color: 'var(--ink)',
              }}
            />
          </div>

          {/* Recipe URL (Cook mode) */}
          {mode === 'cook' && (
            <div>
              <label
                htmlFor="meal-recipe-url"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--ink-muted)' }}
              >
                Recipe link (optional)
              </label>
              <input
                id="meal-recipe-url"
                name="recipeUrl"
                type="url"
                value={recipeUrl}
                onChange={(e) => setRecipeUrl(e.target.value)}
                placeholder="https://..."
                className="field-input w-full rounded-xl border px-3.5 py-2 text-sm outline-none focus:border-[var(--cook)]"
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink)',
                }}
              />
              <div className="field-error">Enter a full URL starting with https:// or http://.</div>
            </div>
          )}

          {/* Delete option if editing existing */}
          {existingEntry && (
            <div
              className="rounded-xl border p-3"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
            >
              {linkedChildren.length > 0 && (
                <label className="mb-2 flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={alsoDeleteLinked}
                    onChange={(e) => setAlsoDeleteLinked(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  <span>
                    Also clear {linkedChildren.length} linked leftover{' '}
                    {linkedChildren.length === 1 ? 'slot' : 'slots'}
                  </span>
                </label>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleDelete()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold transition-opacity hover:opacity-80 disabled:opacity-50"
                style={{ color: 'var(--error)' }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear this meal slot
              </button>
            </div>
          )}

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-80"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--ink)',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{
                backgroundColor:
                  mode === 'cook'
                    ? 'var(--cook)'
                    : mode === 'leftovers'
                      ? 'var(--leftover)'
                      : 'var(--out)',
              }}
            >
              {saving ? 'Saving…' : existingEntry ? 'Save changes' : 'Add to plan'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
