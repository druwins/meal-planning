import { useId, useRef } from 'react';
import { Cloud, Database, HardDrive, ShieldCheck, X } from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import type { SyncMode } from '../types/meal';

interface PrivacyDialogProps {
  open: boolean;
  syncMode: SyncMode;
  onClose: () => void;
}

export function PrivacyDialog({ open, syncMode, onClose }: PrivacyDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();

  useModalDialog(dialogRef, open, onClose);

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
              style={{ backgroundColor: 'var(--leftover-bg)', color: 'var(--leftover)' }}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h1 id={headingId} className="font-display text-xl font-bold leading-tight">
                Privacy &amp; Data Notice
              </h1>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                {syncMode === 'supabase'
                  ? 'Cloud sync active via Supabase'
                  : 'Local mode active — browser-only storage'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy notice"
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

        <div className="space-y-3.5 overflow-y-auto px-5 py-4 text-xs leading-relaxed">
          <section
            className="rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--leftover-bg)',
              borderColor: 'var(--leftover-border)',
            }}
          >
            <h2
              className="flex items-center gap-1.5 text-sm font-semibold"
              style={{ color: 'var(--leftover)' }}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              No Analytics, Ads, or Tracking Cookies
            </h2>
            <p className="mt-1" style={{ color: 'var(--ink-muted)' }}>
              CookOnce does not load third-party analytics, advertising scripts, telemetry, or
              tracking cookies, and does not sell or share your information with third parties.
            </p>
          </section>

          <section
            className="rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border)',
            }}
          >
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <HardDrive
                className="h-4 w-4 shrink-0"
                style={{ color: 'var(--cook)' }}
                aria-hidden="true"
              />
              Browser-Only Local Storage (Default Mode)
            </h2>
            <p className="mt-1" style={{ color: 'var(--ink-muted)' }}>
              In Local Mode, your meal plans, household/member names, notes, and recipe links are
              stored exclusively in this browser&apos;s <code>localStorage</code> (key{' '}
              <code>cookonce.local.v1</code>). Nothing leaves your device, and you can reset or
              clear local data anytime from Kitchen Settings or your browser&apos;s site settings.
            </p>
          </section>

          <section
            className="rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border)',
            }}
          >
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <Cloud
                className="h-4 w-4 shrink-0"
                style={{ color: 'var(--cook)' }}
                aria-hidden="true"
              />
              Optional Partner Sync (Supabase)
            </h2>
            <p className="mt-1" style={{ color: 'var(--ink-muted)' }}>
              When configured with Supabase credentials and signed in, CookOnce connects over HTTPS
              and secure WebSockets (<code>wss://</code>) to the configured Supabase project to
              authenticate your account and sync household meal plans in real time. Your sign-in
              session token is persisted in browser <code>localStorage</code> until you sign out.
            </p>
          </section>

          <section
            className="rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border)',
            }}
          >
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <Database
                className="h-4 w-4 shrink-0"
                style={{ color: 'var(--cook)' }}
                aria-hidden="true"
              />
              Offline Cache, Hosting &amp; External Links
            </h2>
            <p className="mt-1" style={{ color: 'var(--ink-muted)' }}>
              A service worker caches static app files locally for faster repeat loads and offline
              access; it never caches Supabase API or realtime traffic. Static files are hosted on
              GitHub Pages, which processes standard HTTP request metadata (such as IP address and
              user agent). Opening any recipe link you save navigates directly to that external site
              under its own privacy policy.
            </p>
          </section>
        </div>

        <form
          method="dialog"
          className="flex justify-end border-t px-5 py-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <button
            type="submit"
            autoFocus
            className="rounded-xl border px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-80"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--ink)',
            }}
          >
            Close
          </button>
        </form>
      </div>
    </dialog>
  );
}
