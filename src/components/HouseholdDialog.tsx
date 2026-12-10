import { useId, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  LogOut,
  RefreshCw,
  Share2,
  Trash2,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import type { LiveStatus } from '../hooks/useMealPlanner';
import type { Household, HouseholdMember, SyncMode } from '../types/meal';

interface HouseholdDialogProps {
  open: boolean;
  syncMode: SyncMode;
  liveStatus: LiveStatus;
  household: Household | null;
  members: HouseholdMember[];
  userEmail: string | null;
  onClose: () => void;
  onSignOut: () => Promise<void>;
  onResetLocalDemo: () => void;
  onClearLocalWeek: () => void;
}

export function HouseholdDialog({
  open,
  syncMode,
  liveStatus,
  household,
  members,
  userEmail,
  onClose,
  onSignOut,
  onResetLocalDemo,
  onClearLocalWeek,
}: HouseholdDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  useModalDialog(dialogRef, open, onClose);

  const shareUrl =
    household && typeof window !== 'undefined'
      ? `${window.location.origin}${import.meta.env.BASE_URL}?join=${encodeURIComponent(household.inviteCode)}`
      : '';

  const copyText = async (value: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Fallback ignored if clipboard permission denied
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
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--cook-bg)', color: 'var(--cook)' }}
            >
              <Users className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h1 id={headingId} className="font-display text-xl font-bold leading-tight">
                {household?.name ?? 'Our Kitchen'}
              </h1>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                {syncMode === 'supabase'
                  ? liveStatus === 'live'
                    ? 'Live cloud sync active'
                    : 'Connected to Supabase'
                  : 'Local preview mode'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close kitchen settings"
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

        <div className="space-y-5 overflow-y-auto px-5 py-4">
          {syncMode === 'supabase' && household ? (
            <>
              <section
                className="rounded-xl border p-4"
                style={{
                  backgroundColor: 'var(--leftover-bg)',
                  borderColor: 'var(--leftover-border)',
                }}
              >
                <div
                  className="flex items-center gap-2 text-sm font-semibold"
                  style={{ color: 'var(--leftover)' }}
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  Share with your partner
                </div>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                  Send this invite link or 6-letter code so you both see and edit the exact same
                  weekly meal plan in real time.
                </p>

                <div
                  className="mt-3 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
                >
                  <code className="font-mono text-lg font-bold tracking-[0.2em]">
                    {household.inviteCode}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copyText(household.inviteCode, 'code')}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-opacity hover:opacity-80"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--bg-subtle)',
                    }}
                  >
                    {copied === 'code' ? (
                      <>
                        <Check className="h-3.5 w-3.5" style={{ color: 'var(--leftover)' }} />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy code
                      </>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void copyText(shareUrl, 'link')}
                  className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--leftover)' }}
                >
                  {copied === 'link' ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Invite link copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy invite link
                    </>
                  )}
                </button>
              </section>

              <section>
                <h2
                  className="mb-2 text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Household members ({members.length})
                </h2>
                <ul className="space-y-1.5">
                  {members.map((member) => (
                    <li
                      key={member.userId}
                      className="flex items-center justify-between rounded-xl border px-3.5 py-2 text-sm"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
                    >
                      <span className="font-medium">{member.displayName}</span>
                      <span className="text-xs capitalize" style={{ color: 'var(--ink-muted)' }}>
                        {member.role}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>

              <div
                className="flex items-center justify-between border-t pt-4"
                style={{ borderColor: 'var(--border)' }}
              >
                <span className="truncate text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Signed in as {userEmail}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void onSignOut();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-80"
                  style={{
                    borderColor: 'var(--border)',
                    color: 'var(--error)',
                  }}
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </>
          ) : (
            <>
              <section
                className="rounded-xl border p-4"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border)',
                }}
              >
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <WifiOff
                    className="h-4 w-4"
                    style={{ color: 'var(--cook)' }}
                    aria-hidden="true"
                  />
                  Running in Local Mode
                </div>
                <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                  Your meal plan is saved right in this browser so you can try everything
                  immediately. To sync live between your phone and your wife&apos;s phone:
                </p>
                <ol
                  className="mt-2.5 list-decimal space-y-1 pl-4 text-xs leading-relaxed"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <li>Create (or reuse) a Supabase project at supabase.com.</li>
                  <li>
                    Run <code>supabase/schema.sql</code> in the SQL Editor, then add{' '}
                    <code>meal_planning</code> under{' '}
                    <strong>Project Settings → Data API → Exposed schemas</strong>.
                  </li>
                  <li>
                    Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to{' '}
                    <code>.env.local</code> (or GitHub Actions variables/secrets).
                  </li>
                </ol>
                <div
                  className="mt-3 flex items-center gap-1.5 text-xs font-medium"
                  style={{ color: 'var(--leftover)' }}
                >
                  <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                  Once configured, real-time partner sync &amp; invite links activate automatically.
                </div>
              </section>

              <section className="space-y-2">
                <h2
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Local week tools
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetLocalDemo();
                      onClose();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-opacity hover:opacity-80"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--bg-subtle)',
                    }}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Load sample week
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearLocalWeek();
                      onClose();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-opacity hover:opacity-80"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--error)',
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear this week
                  </button>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
