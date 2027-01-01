import { Arrow, Brand } from "./brand";
import { HeroPreview } from "./hero-preview";

const BUILT_WITH = ["Next.js", "Trigger.dev", "Claude", "Vercel", "TypeScript", "Zod"];

/** The top of the page: what this is, and the two ways in. */
export function Hero({
  busy,
  signedIn,
  onSample,
  onSignIn,
  onSignOut,
}: {
  busy: boolean;
  signedIn: boolean;
  onSample: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}) {
  return (
    <header className="relative overflow-hidden">
      <div aria-hidden className="aurora absolute inset-0" />
      <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <nav aria-label="Main" className="flex items-center justify-between gap-4 py-5">
          <Brand />
          <div className="text-slate hidden items-center gap-8 text-sm font-medium md:flex">
            <a href="#features" className="hover:text-ink">
              What you get
            </a>
            <a href="#scoring" className="hover:text-ink">
              Scoring
            </a>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              className="hover:text-brand focus-visible:outline-brand cursor-pointer rounded px-1 text-sm font-semibold focus-visible:outline-2"
              onClick={signedIn ? onSignOut : onSignIn}
            >
              {signedIn ? "Sign out" : "Sign in"}
            </button>
            <a href="#analyze" className="button button-quiet px-4 py-2 text-sm max-sm:hidden">
              Open the form
            </a>
          </div>
        </nav>

        <div className="pt-12 pb-20 text-center sm:pt-20">
          <p className="border-line inline-flex items-center gap-2 rounded-full border bg-white/70 px-4 py-1.5 text-sm font-medium">
            <span aria-hidden className="bg-brand size-1.5 rounded-full" />
            Scored by Claude Sonnet 5.6
          </p>
          <h1 className="display mx-auto mt-6 max-w-3xl text-[2.25rem] sm:text-6xl lg:text-7xl">
            Find out which leads <span className="display-accent">are worth your week</span>
          </h1>
          <p className="text-slate mx-auto mt-6 max-w-xl text-lg leading-relaxed">
            Describe a sales lead in a minute. Get a score out of 100, the reasons behind it, the
            risks and what to do next.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-x-8 gap-y-5">
            <a href="#analyze" className="button button-primary">
              Analyze a lead <Arrow />
            </a>
            <button type="button" className="link" onClick={onSample} disabled={busy}>
              View sample result
            </button>
          </div>
          <HeroPreview />
        </div>

        <div className="pb-14 text-center">
          <p className="text-slate text-sm">Built with</p>
          <ul className="text-slate/80 mt-4 flex flex-wrap justify-center gap-x-10 gap-y-3 text-xl font-semibold tracking-tight">
            {BUILT_WITH.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
      </div>
    </header>
  );
}
