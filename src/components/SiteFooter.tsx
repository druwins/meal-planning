interface SiteFooterProps {
  onOpenPrivacy: () => void;
}

const COPYRIGHT_START_YEAR = 2026;

function getCopyrightYears(): string {
  const currentYear = new Date().getFullYear();
  return currentYear > COPYRIGHT_START_YEAR
    ? `${COPYRIGHT_START_YEAR}–${currentYear}`
    : String(COPYRIGHT_START_YEAR);
}

export function SiteFooter({ onOpenPrivacy }: SiteFooterProps) {
  const copyrightYears = getCopyrightYears();

  return (
    <footer
      className="mt-auto border-t px-4 pt-5 sm:px-6"
      style={{
        borderColor: 'var(--border)',
        paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-center text-xs"
        style={{ color: 'var(--ink-muted)' }}
      >
        <p>© {copyrightYears} Brian Amelio. All rights reserved.</p>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={onOpenPrivacy}
          className="cursor-pointer rounded-sm font-medium underline decoration-current/50 underline-offset-2 transition-colors hover:text-[var(--ink)] hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{ color: 'var(--ink-muted)' }}
        >
          Privacy
        </button>
      </div>
    </footer>
  );
}
