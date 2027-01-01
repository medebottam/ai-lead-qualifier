import type { ReactNode } from "react";
import type { Qualification } from "../../tools/schema";
import { ScoreBar } from "./score-bar";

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
  running: "Scoring the lead",
} as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-9">
      <h3 className="text-lg font-semibold">{title}</h3>
      <div className="mt-2 max-w-prose leading-relaxed text-white/85">{children}</div>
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
  const toHot = 75 - result.totalScore;
  return (
    <>
      {isSample && (
        <p className="mb-6 rounded-md border border-white/30 px-3 py-2 text-sm text-white/85">
          Sample result for a made-up lead. No AI call was made.
        </p>
      )}
      <h2 className={`verdict verdict-${result.verdict}`}>{VERDICTS[result.verdict]}</h2>
      <p className="mt-4 mb-7 text-lg text-white/85">
        <strong className="text-2xl font-bold text-white tabular-nums">{result.totalScore}</strong>{" "}
        of 100
        {toHot > 0 && `, ${toHot} short of hot`}
      </p>
      <ScoreBar result={result} />

      <p className="mt-8 max-w-prose text-lg leading-relaxed">{result.summary}</p>
      <Section title="Next step">
        <p className="border-l-4 border-white pl-4 text-white">{result.nextStep}</p>
      </Section>
      <Section title="Why this score">
        <dl className="space-y-4">
          {result.criteria.map((criterion) => (
            <div key={criterion.id}>
              <dt className="flex justify-between gap-4 font-semibold text-white">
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
          <h2 className="text-3xl font-bold">Scored out of 100</h2>
          <p className="mt-3 mb-8 max-w-prose text-white/85">
            Five things decide how warm a lead is. Fill in the form to see how yours does.
          </p>
          <ScoreBar />
          <p className="mt-8 text-white/85">
            <span className="text-hot font-semibold">Hot</span> is 75 or more,{" "}
            <span className="text-warm font-semibold">warm</span> is 50 to 74 and{" "}
            <span className="text-cold font-semibold">cold</span> is below 50.
          </p>
        </>
      )}

      {stage.kind === "working" && (
        <>
          <h2 className="text-3xl font-bold">{PROGRESS[stage.phase]}</h2>
          <p className="mt-3 mb-8 text-white/85">This usually takes under 15 seconds.</p>
          <ScoreBar waiting />
        </>
      )}

      {stage.kind === "result" && <Result result={stage.result} isSample={stage.isSample} />}

      {stage.kind === "problem" && (
        <>
          <h2 className="text-3xl font-bold">{stage.title}</h2>
          <p className="mt-3 max-w-prose text-white/85">{stage.message}</p>
          <button
            type="button"
            className="button button-quiet mt-6"
            onClick={() => (stage.runId ? onCheckAgain(stage.runId) : onRetry())}
          >
            {stage.runId ? "Check again" : "Try again"}
          </button>
          {stage.reference && (
            <p className="mt-6 text-sm text-white/60">Reference: {stage.reference}</p>
          )}
        </>
      )}
    </>
  );
}
