/** The product mark: three bars rising, cold to hot. */
export function Brand() {
  return (
    <span className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <defs>
          <linearGradient id="brand-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2453e0" />
            <stop offset="1" stopColor="#0b7cae" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="9" fill="url(#brand-fill)" />
        <rect x="7" y="17" width="4.5" height="8" rx="1.5" fill="#fff" opacity="0.65" />
        <rect x="13.75" y="12" width="4.5" height="13" rx="1.5" fill="#fff" opacity="0.82" />
        <rect x="20.5" y="7" width="4.5" height="18" rx="1.5" fill="#fff" />
      </svg>
      Lead Qualifier
    </span>
  );
}

export function Arrow() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" aria-hidden fill="none" stroke="currentColor">
      <path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}
