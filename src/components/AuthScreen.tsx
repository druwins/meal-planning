import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Flame, Repeat2 } from 'lucide-react';

interface AuthScreenProps {
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (email: string, password: string) => Promise<{ needsEmailConfirmation: boolean }>;
}

export function AuthScreen({ onSignIn, onSignUp }: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const isSignUp = mode === 'signup';

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (isSignUp) {
        const res = await onSignUp(email.trim(), password);
        if (res.needsEmailConfirmation) {
          setConfirmationSent(true);
        }
      } else {
        await onSignIn(email.trim(), password);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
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
        <div className="mb-6 flex items-center gap-3">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-white"
            style={{ backgroundColor: 'var(--cook)' }}
          >
            <Flame className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold leading-none">CookOnce</h1>
            <p
              className="mt-1 flex items-center gap-1 text-xs"
              style={{ color: 'var(--ink-muted)' }}
            >
              <Repeat2
                className="h-3.5 w-3.5"
                style={{ color: 'var(--leftover)' }}
                aria-hidden="true"
              />
              Cook once a day, link leftovers, share live
            </p>
          </div>
        </div>

        {confirmationSent ? (
          <div
            className="rounded-2xl border p-4 text-sm"
            style={{
              backgroundColor: 'var(--leftover-bg)',
              borderColor: 'var(--leftover-border)',
              color: 'var(--leftover)',
            }}
          >
            <p className="font-semibold">Check your email to confirm your account</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
              We sent a confirmation link to <strong>{email}</strong>. Once confirmed, come back and
              sign in to create or join your shared kitchen.
            </p>
            <button
              type="button"
              onClick={() => {
                setConfirmationSent(false);
                setMode('signin');
              }}
              className="mt-3 rounded-xl px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--leftover)' }}
            >
              Back to Sign in
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <h2 className="text-lg font-bold">
              {isSignUp ? 'Create your account' : 'Sign in to your kitchen'}
            </h2>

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
              <label htmlFor="email" className="mb-1 block text-sm font-semibold">
                Email address
              </label>
              <span
                id="email-hint"
                className="mb-1.5 block text-xs"
                style={{ color: 'var(--ink-muted)' }}
              >
                Format: you@example.com
              </span>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="username"
                spellCheck={false}
                enterKeyHint="next"
                aria-describedby="email-hint"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field-input w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--cook)]"
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink)',
                }}
              />
              <div className="field-error">
                Enter an email address in the format you@example.com.
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-semibold">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-medium hover:opacity-80"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {showPassword ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      Hide password
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Show password
                    </>
                  )}
                </button>
              </div>
              {isSignUp && (
                <span
                  id="password-hint"
                  className="mb-1.5 block text-xs"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Use at least 6 characters.
                </span>
              )}
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                enterKeyHint="done"
                aria-describedby={isSignUp ? 'password-hint' : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field-input w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--cook)]"
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink)',
                }}
              />
              <div className="field-error">Password must be at least 6 characters.</div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl px-4 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: 'var(--cook)' }}
            >
              {submitting ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
            </button>

            <div className="pt-2 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
              {isSignUp ? 'Already have an account?' : 'New to CookOnce?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode(isSignUp ? 'signin' : 'signup');
                }}
                className="font-semibold underline underline-offset-2"
                style={{ color: 'var(--cook)' }}
              >
                {isSignUp ? 'Sign in' : 'Create an account'}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
