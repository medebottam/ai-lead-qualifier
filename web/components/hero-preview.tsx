import { FILL } from "./score-bar";
import { SAMPLE_NEXT_STEP, sampleResult } from "../lib/sample-result";

const { verdict, totalScore, criteria } = sampleResult;

const FACTS = [
  ["Company", "Brightpath Accounting"],
  ["Team size", "11 to 50"],
  ["Came from", "Website form"],
] as const;

/**
 * A picture of the product built from the sample result, so the numbers in it are real
 * output for a made-up lead and not marketing figures.
 */
export function HeroPreview() {
  return (
    <div
      role="img"
      aria-label={`Preview of a sample result: a warm lead scoring ${totalScore} of 100`}
      className="relative mx-auto mt-16 max-w-4xl text-left"
    >
      <div
        aria-hidden
        className="card shadow-float mx-auto mb-3 flex w-52 items-center justify-between gap-3 p-4 md:absolute md:-top-10 md:-right-14 md:mb-0 md:z-10"
      >
        <div>
          <p className="text-slate text-sm">Lead score</p>
          <p className="text-4xl font-semibold tracking-tight tabular-nums">{totalScore}</p>
        </div>
        <span className="text-warm-ink bg-warm/20 rounded-full px-3 py-1 text-sm font-semibold">
          Warm
        </span>
      </div>
      <div
        aria-hidden
        className="shadow-float rounded-3xl border border-white bg-white/65 p-3 backdrop-blur sm:p-5 md:pb-16"
      >
        <div className="grid gap-3 sm:gap-5 md:grid-cols-[5fr_6fr]">
          <div className="card p-5">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Sample lead</span>
              <span className="bg-mist text-slate rounded-full px-2.5 py-1 text-xs">Made up</span>
            </div>
            <p className="mt-4 text-xl font-semibold tracking-tight">Tom Becker</p>
            <p className="text-slate text-sm">Operations Manager</p>
            <dl className="mt-4 space-y-2 text-sm">
              {FACTS.map(([term, value]) => (
                <div key={term} className="border-line flex justify-between gap-3 border-t pt-2">
                  <dt className="text-slate">{term}</dt>
                  <dd className="text-right font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="bg-mist mt-4 rounded-xl p-3 text-sm leading-relaxed">
              “We spend a lot of time chasing clients for documents and sorting their emails.”
            </p>
          </div>

          <div className="card p-5">
            <span className="font-semibold">Score by criterion</span>
            <ul className="mt-5 space-y-4">
              {criteria.map((criterion) => (
                <li key={criterion.id} className="text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate">{criterion.label}</span>
                    <span className="font-semibold tabular-nums">
                      {criterion.score}/{criterion.max}
                    </span>
                  </div>
                  <div className="bg-brand/10 mt-1.5 h-2 rounded-full">
                    <div
                      className={`h-full rounded-full ${FILL[verdict]}`}
                      style={{ width: `${(criterion.score / criterion.max) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div
        aria-hidden
        className="card shadow-float relative mx-auto mt-3 max-w-2xl p-4 sm:p-5 md:-mt-10"
      >
        <ul className="flex flex-wrap gap-2 text-sm font-medium">
          {["Next step", "Summary", "Warning signs", "Questions"].map((label, index) => (
            <li
              key={label}
              className={`rounded-full border px-3 py-1 ${
                index === 0 ? "border-brand bg-brand/10 text-brand" : "border-line text-slate"
              }`}
            >
              {label}
            </li>
          ))}
        </ul>
        <p className="bg-mist mt-3 rounded-xl p-4 font-medium">{SAMPLE_NEXT_STEP}</p>
      </div>
    </div>
  );
}
