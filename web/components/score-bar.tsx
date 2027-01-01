import { CRITERIA, type CriterionId, type Qualification, type Verdict } from "../../tools/schema";

const SHORT_LABELS: Record<CriterionId, string> = {
  need: "Need",
  budget: "Budget",
  authority: "Authority",
  timeline: "Timing",
  fit: "Fit",
};

const FILL: Record<Verdict, string> = { hot: "bg-hot", warm: "bg-warm", cold: "bg-cold" };

/**
 * The 100 points drawn as one bar. Each segment is as wide as the criterion is worth and is
 * filled as far as the lead scored, so both the weighting and the gaps are visible.
 */
export function ScoreBar({ result, waiting }: { result?: Qualification; waiting?: boolean }) {
  const scores = new Map(result?.criteria.map((criterion) => [criterion.id, criterion.score]));
  const description = result
    ? `Score ${result.totalScore} of 100. ` +
      result.criteria.map((c) => `${c.label} ${c.score} of ${c.max}`).join(", ")
    : `Points available: ${CRITERIA.map((c) => `${c.label} ${c.max}`).join(", ")}`;

  return (
    <div role="img" aria-label={description} className="flex gap-1">
      {CRITERIA.map(({ id, max }, index) => {
        const score = scores.get(id);
        return (
          <div key={id} className="min-w-0" style={{ flex: `${max} 1 0%` }} aria-hidden>
            <div
              className={`h-9 overflow-hidden rounded-sm bg-white/15 ${waiting ? "segment-waiting" : ""}`}
              style={{ animationDelay: waiting ? `${index * 160}ms` : undefined }}
            >
              {result && (
                <div
                  className={`segment-fill h-full ${FILL[result.verdict]}`}
                  style={{
                    width: `${((score ?? 0) / max) * 100}%`,
                    animationDelay: `${index * 140}ms`,
                  }}
                />
              )}
            </div>
            <div className="mt-2 text-xs leading-tight text-white/75 sm:text-sm">
              <div className="truncate">{SHORT_LABELS[id]}</div>
              <div className="font-semibold text-white tabular-nums">
                {score === undefined ? max : `${score}/${max}`}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** The score each verdict needs, in the colour that verdict is drawn in. */
export function VerdictBands({ className }: { className: string }) {
  return (
    <p className={className}>
      <span className="text-hot font-semibold">Hot</span> is 75 or more,{" "}
      <span className="text-warm font-semibold">warm</span> is 50 to 74 and{" "}
      <span className="text-cold font-semibold">cold</span> is below 50.
    </p>
  );
}
