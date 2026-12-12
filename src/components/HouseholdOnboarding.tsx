import { useState, type FormEvent } from 'react';
import { Home, KeyRound, LogOut } from 'lucide-react';

interface HouseholdOnboardingProps {
  initialJoinCode: string;
  userEmail: string | null;
  onCreateHousehold: (name: string, displayName: string) => Promise<void>;
  onJoinHousehold: (inviteCode: string, displayName: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function HouseholdOnboarding({
  initialJoinCode,
  userEmail,
  onCreateHousehold,
  onJoinHousehold,
  onSignOut,
}: HouseholdOnboardingProps) {
  const [tab, setTab] = useState<'create' | 'join'>(initialJoinCode ? 'join' : 'create');
  const [displayName, setDisplayName] = useState('');
  const [householdName, setHouseholdName] = useState('Our Kitchen');
  const [inviteCode, setInviteCode] = useState(initialJoinCode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (tab === 'create') {
        await onCreateHousehold(householdName.trim() || 'Our Kitchen', displayName.trim());
      } else {
        await onJoinHousehold(inviteCode.trim(), displayName.trim());
      }
      // Clean ?join= param from URL once joined
      if (window.location.search.includes('join=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong. Please check and retry.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-10">
      <div
        className="rounded-3xl border p-6 shadow-sm sm:p-8"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        <h1 className="font-display text-2xl font-bold">Set up your shared kitchen</h1>
        <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
          Start a new kitchen and invite your wife with a 6-character code, or join the one she
          already created.
        </p>

        <div
          className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl p-1"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          <button
            type="button"
            onClick={() => {
              setTab('create');
              setError(null);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: tab === 'create' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'create' ? 'var(--ink)' : 'var(--ink-muted)',
            }}
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            Create kitchen
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('join');
              setError(null);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: tab === 'join' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'join' ? 'var(--ink)' : 'var(--ink-muted)',
            }}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            Join with code
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border px-3.5 py-2.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--error-bg)',
                borderColor: 'var(--error)',
                color: 'var(--error)',
              }}
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="display-name" className="mb-1 block text-sm font-semibold">
              Your name
            </label>
            <input
              id="display-name"
              name="displayName"
              type="text"
              required
              autoComplete="name"
              placeholder="e.g., Alex"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="field-input w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--cook)]"
              style={{
                backgroundColor: 'var(--bg-page)',
                borderColor: 'var(--border-strong)',
                color: 'var(--ink)',
              }}
            />
            <div className="field-error">
              Please enter your name so your partner sees who is cooking.
            </div>
          </div>

          {tab === 'create' ? (
            <div>
              <label htmlFor="household-name" className="mb-1 block text-sm font-semibold">
                Kitchen name
              </label>
              <input
                id="household-name"
                name="householdName"
                type="text"
                required
                value={householdName}
                onChange={(e) => setHouseholdName(e.target.value)}
                className="field-input w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--cook)]"
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink)',
                }}
              />
              <div className="field-error">Please enter a kitchen name.</div>
            </div>
          ) : (
            <div>
              <label htmlFor="invite-code" className="mb-1 block text-sm font-semibold">
                6-character invite code
              </label>
              <input
                id="invite-code"
                name="inviteCode"
                type="text"
                required
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="e.g., K7M9P2"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                className="field-input w-full rounded-xl border px-3.5 py-2.5 font-mono text-base uppercase tracking-[0.2em] outline-none focus:border-[var(--cook)]"
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink)',
                }}
              />
              <div className="field-error">Enter the invite code shared by your partner.</div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl px-4 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: 'var(--cook)' }}
          >
            {submitting
              ? 'Setting up…'
              : tab === 'create'
                ? 'Create shared kitchen'
                : 'Join shared kitchen'}
          </button>
        </form>

        <div
          className="mt-6 flex items-center justify-between border-t pt-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <span className="truncate text-xs" style={{ color: 'var(--ink-muted)' }}>
            {userEmail}
          </span>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1 text-xs font-semibold hover:opacity-80"
            style={{ color: 'var(--ink-muted)' }}
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </div>
    </main>
  );
}
