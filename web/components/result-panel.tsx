import type { ReactNode } from "react";
import { HOT_FROM } from "../../tools/score-lead";
import type { Qualification } from "../../tools/schema";
import { ScoreBar, VerdictBands } from "./score-bar";

export type Stage =
  | { kind: "idle" }
  | { kind: "working"; phase: "sending" | "queued" | "running" }
  | { kind: "result"; result: Qualification; isSample: boolean }
  /** `runId` is set when the run may still finish, so it can be checked again for free. */
  | { kind: "problem"; title: string; message: string; runId?: string; reference?: string };

const VERDICTS = { hot: "Hot", warm: "Warm", cold: "Cold" } as const;

const PROGRESS = {
  sending: "Sending the lead",
  queued: "Waiting to start",
  running: "Analyzing the lead",
} as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-9">
      <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
      <div className="text-slate mt-2 max-w-prose leading-relaxed">{children}</div>
    </section>
  );
}

function List({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) return <p>{empty}</p>;
  return (
    <ul className="list-disc space-y-1.5 pl-5">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

function Result({ result, isSample }: { result: Qualification; isSample: boolean }) {
  const toHot = HOT_FROM - result.totalScore;
  return (
    <>
      {isSample && (
        <p className="bg-brand/10 text-brand mb-6 rounded-xl px-3.5 py-2.5 text-sm font-medium">
          Sample result for a made-up lead. No AI call was made.
        </p>
      )}
      <h2 className={`verdict verdict-${result.verdict}`}>{VERDICTS[result.verdict]}</h2>
      <p className="text-slate mt-3 mb-7 text-lg">
        <strong className="text-ink text-3xl font-semibold tabular-nums">
          {result.totalScore}
        </strong>{" "}
        of 100
        {toHot > 0 && `, ${toHot} short of hot`}
      </p>
      <ScoreBar result={result} />

      <p className="mt-8 max-w-prose text-lg leading-relaxed">{result.summary}</p>
      <Section title="Next step">
        <p className="bg-brand/10 text-ink rounded-xl p-4 font-medium">{result.nextStep}</p>
      </Section>
      <Section title="Why this score">
        <dl className="space-y-4">
          {result.criteria.map((criterion) => (
            <div key={criterion.id}>
              <dt className="text-ink flex justify-between gap-4 font-semibold">
                <span>{criterion.label}</span>
                <span className="tabular-nums">
                  {criterion.score}/{criterion.max}
                </span>
              </dt>
              <dd>{criterion.reason}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section title="Warning signs">
        <List items={result.redFlags} empty="None found." />
      </Section>
      <Section title="Questions to ask">
        <List items={result.missingInfo} empty="Nothing important is missing." />
      </Section>
    </>
  );
}

export function ResultPanel({
  stage,
  onRetry,
  onCheckAgain,
}: {
  stage: Stage;
  onRetry: () => void;
  onCheckAgain: (runId: string) => void;
}) {
  return (
    <>
      {/* Screen readers hear each change of state without the whole result being read out. */}
      <p role="status" className="sr-only">
        {stage.kind === "working" && PROGRESS[stage.phase]}
        {stage.kind === "result" &&
          `${VERDICTS[stage.result.verdict]} lead, ${stage.result.totalScore} of 100`}
        {stage.kind === "problem" && stage.title}
      </p>

      {stage.kind === "idle" && (
        <>
          <h2 className="display text-3xl">Scored out of 100</h2>
          <p className="text-slate mt-3 mb-8 max-w-prose">
            Five things decide how warm a lead is. Fill in the form to see how yours does.
          </p>
          <ScoreBar />
          <VerdictBands className="text-slate mt-8" />
          <p className="border-line text-slate mt-8 border-t pt-6">
            You get a verdict, a reason for each score, warning signs, questions to ask and a next
            step.
          </p>
        </>
      )}

      {stage.kind === "working" && (
        <>
          <h2 className="display text-3xl">{PROGRESS[stage.phase]}</h2>
          <p className="text-slate mt-3 mb-8">This usually takes under 15 seconds.</p>
          <ScoreBar waiting />
        </>
      )}

      {stage.kind === "result" && <Result result={stage.result} isSample={stage.isSample} />}

      {stage.kind === "problem" && (
        <>
          <h2 className="display text-3xl">{stage.title}</h2>
          <p className="text-slate mt-3 max-w-prose">{stage.message}</p>
          <button
            type="button"
            className="button button-quiet mt-6"
            onClick={() => (stage.runId ? onCheckAgain(stage.runId) : onRetry())}
          >
            {stage.runId ? "Check again" : "Try again"}
          </button>
          {stage.reference && (
            <p className="text-slate mt-6 text-sm break-all">Reference: {stage.reference}</p>
          )}
        </>
      )}
    </>
  );
}
