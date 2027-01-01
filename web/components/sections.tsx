/** The explanatory sections below the form. All fixed content. */
import type { ReactNode } from "react";
import { HOT_FROM, WARM_FROM } from "../../tools/score-lead";
import { CRITERIA } from "../../tools/schema";
import { SAMPLE_NEXT_STEP, sampleResult } from "../lib/sample-result";
import { Arrow, Brand } from "./brand";

const REPOSITORY = "https://github.com/medebottam/ai-lead-qualifier";

export function SectionHeading({ first, accent }: { first: string; accent: string }) {
  return (
    <h2 className="display mx-auto max-w-2xl text-center text-4xl sm:text-5xl">
      {first} <span className="display-accent">{accent}</span>
    </h2>
  );
}

function Feature({
  title,
  text,
  wide,
  children,
}: {
  title: string;
  text: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <li
      className={`card from-mist flex flex-col bg-linear-to-b to-white p-4 ${wide ? "lg:col-span-3" : "lg:col-span-2"}`}
    >
      <div
        aria-hidden
        className="border-line flex flex-col lg:min-h-44 justify-center rounded-xl border bg-white p-5 text-sm"
      >
        {children}
      </div>
      <h3 className="mt-5 px-2 text-lg font-semibold tracking-tight">{title}</h3>
      <p className="text-slate mt-1 px-2 pb-2 leading-relaxed">{text}</p>
    </li>
  );
}

export function Features() {
  const [need] = sampleResult.criteria;
  return (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-24 sm:px-8">
      <SectionHeading first="One score." accent="Every reason behind it." />
      <ul className="mt-14 grid gap-5 lg:grid-cols-6">
        <Feature
          wide
          title="Five things that decide a lead"
          text="Each is worth a fixed number of points, so two leads are judged the same way."
        >
          <ul className="space-y-2">
            {CRITERIA.map((criterion) => (
              <li key={criterion.id} className="flex items-center justify-between">
                <span>{criterion.label}</span>
                <span className="bg-brand/10 text-brand rounded-full px-2.5 py-0.5 font-semibold">
                  {criterion.max} points
                </span>
              </li>
            ))}
          </ul>
        </Feature>
        <Feature
          wide
          title="A reason for every number"
          text="Each score says what in the lead earned it, or what was missing."
        >
          <p className="flex justify-between font-semibold">
            <span>{need?.label}</span>
            <span className="tabular-nums">
              {need?.score}/{need?.max}
            </span>
          </p>
          <p className="text-slate mt-2 leading-relaxed">{need?.reason}</p>
        </Feature>
        <Feature
          title="Warning signs"
          text="What could stall the deal, before you spend time on it."
        >
          <p className="bg-hot/10 text-hot-ink rounded-xl p-4 font-medium">
            {sampleResult.redFlags[0]}
          </p>
        </Feature>
        <Feature title="Questions to ask" text="What you still need to learn on the first call.">
          <p className="bg-mist rounded-xl p-4 font-medium">{sampleResult.missingInfo[3]}</p>
        </Feature>
        <Feature title="A next step" text="One concrete action, written for this lead.">
          <p className="bg-cold/15 rounded-xl p-4 font-medium">{SAMPLE_NEXT_STEP}</p>
        </Feature>
      </ul>
    </section>
  );
}

const VERDICTS = [
  {
    name: "Hot",
    range: `${HOT_FROM}+`,
    meaning: "A clear problem, money for it and someone who can say yes.",
    action: "Reply today and book the call.",
    dot: "bg-hot",
  },
  {
    name: "Warm",
    range: `${WARM_FROM}–${HOT_FROM - 1}`,
    meaning: "A real opportunity with gaps in budget, timing or authority.",
    action: "Fill the gaps before you write a proposal.",
    dot: "bg-warm",
    featured: true,
  },
  {
    name: "Cold",
    range: `0–${WARM_FROM - 1}`,
    meaning: "A weak fit, a vague need or not a sales lead at all.",
    action: "Answer briefly and move on.",
    dot: "bg-cold",
  },
];

export function Verdicts() {
  return (
    <section id="scoring" className="mx-auto max-w-5xl scroll-mt-6 px-5 pb-24 sm:px-8">
      <SectionHeading first="Three verdicts," accent="so you know where to start." />
      <ul className="mt-14 grid items-stretch gap-5 md:grid-cols-3">
        {VERDICTS.map((verdict) => (
          <li
            key={verdict.name}
            className={`card flex flex-col p-7 ${
              verdict.featured
                ? "shadow-float border-cold/40 bg-linear-to-br from-cyan-200 via-sky-100 to-white"
                : ""
            }`}
          >
            <p className="flex items-center gap-2 text-lg font-semibold">
              <span aria-hidden className={`size-2.5 rounded-full ${verdict.dot}`} />
              {verdict.name}
            </p>
            <p className="display mt-4 text-5xl tabular-nums">{verdict.range}</p>
            <p className="text-slate mt-1 text-sm">points out of 100</p>
            <p className="mt-6 leading-relaxed">{verdict.meaning}</p>
            <p className="border-line mt-6 border-t pt-4 font-semibold">{verdict.action}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="relative overflow-hidden">
      <div aria-hidden className="aurora absolute inset-0 rotate-180" />
      <div className="relative mx-auto max-w-6xl px-5 pt-20 pb-10 text-center sm:px-8">
        <p className="display mx-auto max-w-xl text-3xl sm:text-4xl">
          Your next lead is waiting to be scored.
        </p>
        <a href="#analyze" className="button button-primary mt-8">
          Analyze a lead <Arrow />
        </a>
        <div className="border-line mt-16 flex flex-wrap items-center justify-between gap-4 border-t pt-8">
          <Brand />
          <p className="text-slate text-sm">A portfolio project built with workflows and tools.</p>
          <a href={REPOSITORY} className="link text-sm">
            Source on GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
