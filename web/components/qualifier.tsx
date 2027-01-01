"use client";

import { useEffect, useRef, useState } from "react";
import { fieldErrorsFrom, LeadSchema } from "../../tools/schema";
import { ApiRequestError, getSession, signOut, submitLead } from "../lib/client/api";
import { loadDraft, saveDraft } from "../lib/client/draft";
import { pollRun } from "../lib/client/poll";
import { sampleResult } from "../lib/sample-result";
import { Hero } from "./hero";
import { type FormValues, LeadForm } from "./lead-form";
import { ResultPanel, type Stage } from "./result-panel";
import { ScoreBar, VerdictBands } from "./score-bar";
import { Features, Footer, SectionHeading, Verdicts } from "./sections";
import { SignInDialog } from "./sign-in-dialog";

/** Holds the page's state: what is typed, and how far the analysis has got. */
export function Qualifier() {
  const [values, setValues] = useState<FormValues>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [stage, setStage] = useState<Stage>({ kind: "idle" });
  const [reveals, setReveals] = useState(0);
  const [signedIn, setSignedIn] = useState(false);
  // Set while the sign-in popup is open. `then` is what the visitor was trying to do.
  const [signInPrompt, setSignInPrompt] = useState<{ then?: () => void } | null>(null);
  const workspace = useRef<HTMLElement>(null);
  const panel = useRef<HTMLElement>(null);
  const current = useRef<AbortController | null>(null);

  useEffect(() => {
    // Session storage only exists in the browser, so it is read after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValues((typed) => ({ ...loadDraft(), ...typed }));
    void getSession().then(setSignedIn);
    return () => current.current?.abort();
  }, []);

  // Brings the verdict into view: the panel on narrow screens, where it sits below the form, and
  // the form and panel together on wide ones. It runs after the page is redrawn, because the
  // panel is hidden on a phone until it has something to show.
  useEffect(() => {
    if (reveals === 0) return;
    const narrow = window.matchMedia("(max-width: 1023px)").matches;
    (narrow ? panel : workspace).current?.scrollIntoView({ block: "start" });
  }, [reveals]);

  const change = (name: string, value: string) => {
    const next = { ...values, [name]: value };
    setValues(next);
    setErrors(({ [name]: _fixed, ...rest }) => rest);
    saveDraft(next);
  };

  /** Starts a new request, cancelling whatever was still waiting. */
  const begin = () => {
    current.current?.abort();
    current.current = new AbortController();
    return current.current.signal;
  };

  const reveal = () => setReveals((count) => count + 1);

  /** `retry` is run again once the visitor has signed in, if that is what was missing. */
  const showProblem = (error: unknown, retry: () => void, runId?: string) => {
    if (!(error instanceof ApiRequestError)) {
      setStage({ kind: "problem", title: "Something went wrong", message: "Try again.", runId });
      return;
    }
    const { code, message, requestId, fieldErrors } = error.error;
    if (code === "unauthorized") {
      setSignedIn(false);
      setStage({ kind: "idle" });
      setSignInPrompt({ then: retry });
      return;
    }
    if (code === "invalid_input" && fieldErrors) {
      setErrors(fieldErrors);
      setStage({ kind: "idle" });
      document.getElementById(Object.keys(fieldErrors)[0] ?? "")?.focus();
      return;
    }
    setStage({
      kind: "problem",
      title: "The analysis did not finish",
      message,
      reference: requestId || undefined,
      // A run that is gone cannot be checked again.
      runId: code === "not_found" ? undefined : runId,
    });
  };

  const follow = async (runId: string, signal = begin()) => {
    setStage({ kind: "working", phase: "queued" });
    try {
      const outcome = await pollRun(runId, {
        signal,
        onPhase: (phase) => setStage({ kind: "working", phase }),
      });
      if (outcome.kind === "completed") {
        setStage({ kind: "result", result: outcome.result, isSample: false });
        reveal();
      } else if (outcome.kind === "failed") {
        setStage({ kind: "problem", title: "The analysis failed", message: outcome.message });
      } else if (outcome.kind === "timeout") {
        setStage({
          kind: "problem",
          title: "Still working",
          message: "This is taking longer than usual. The analysis may yet finish.",
          runId,
        });
      }
    } catch (error) {
      if (!signal.aborted) showProblem(error, () => void follow(runId), runId);
    }
  };

  const analyze = async () => {
    const parsed = LeadSchema.safeParse({ name: "", company: "", need: "", ...values });
    if (!parsed.success) {
      const problems = fieldErrorsFrom(parsed.error);
      setErrors(problems);
      document.getElementById(Object.keys(problems)[0] ?? "name")?.focus();
      return;
    }
    setErrors({});

    const signal = begin();
    setStage({ kind: "working", phase: "sending" });
    if (window.matchMedia("(max-width: 1023px)").matches) reveal();
    try {
      const { runId } = await submitLead(parsed.data);
      setSignedIn(true);
      if (!signal.aborted) await follow(runId, signal);
    } catch (error) {
      if (!signal.aborted) showProblem(error, () => void analyze());
    }
  };

  const signedInFromPrompt = () => {
    const then = signInPrompt?.then;
    setSignedIn(true);
    setSignInPrompt(null);
    then?.();
  };

  const leave = async () => {
    current.current?.abort();
    // The result on screen goes too, for whoever uses the computer next.
    setStage({ kind: "idle" });
    try {
      await signOut();
      setSignedIn(false);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setStage({ kind: "problem", title: "Could not sign out", message: error.message });
        reveal();
      }
    }
  };

  const showSample = () => {
    begin();
    setStage({ kind: "result", result: sampleResult, isSample: true });
    reveal();
  };

  const busy = stage.kind === "working";

  // A result can be taller than the screen, so only the shorter states stay pinned.
  const pinned = stage.kind === "result" ? "" : "lg:sticky lg:top-6";

  return (
    <>
      <Hero
        busy={busy}
        signedIn={signedIn}
        onSample={showSample}
        onSignIn={() => setSignInPrompt({})}
        onSignOut={() => void leave()}
      />

      <main>
        <section id="analyze" ref={workspace} className="bg-mist scroll-mt-0 px-5 py-20 sm:px-8">
          <div className="mx-auto max-w-6xl">
            <SectionHeading first="Try it on" accent="a real lead." />
            {/* On a phone the panel is below the form, so the scoring is shown up here too.
                Screen readers get it from the panel. */}
            <div aria-hidden data-testid="phone-guide" className="card mt-8 p-5 lg:hidden">
              <p className="mb-3 font-semibold">Scored out of 100</p>
              <ScoreBar />
              <VerdictBands className="text-slate mt-4 text-sm" />
            </div>

            <div className="mt-8 grid items-start gap-6 lg:mt-14 lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
              <div className="card shadow-float p-5 sm:p-8">
                <LeadForm
                  values={values}
                  errors={errors}
                  busy={busy}
                  onChange={change}
                  onSubmit={() => void analyze()}
                />
              </div>

              <section
                ref={panel}
                aria-label="Analysis"
                className={`card shadow-float scroll-mt-4 p-5 sm:p-8 ${pinned} ${stage.kind === "idle" ? "max-lg:sr-only" : ""}`}
              >
                <div className="@container">
                  <ResultPanel
                    stage={stage}
                    onRetry={() => void analyze()}
                    onCheckAgain={(runId) => void follow(runId)}
                  />
                </div>
              </section>
            </div>
          </div>
        </section>

        <Features />
        <Verdicts />
      </main>

      <Footer />

      {signInPrompt && (
        <SignInDialog onSignedIn={signedInFromPrompt} onClose={() => setSignInPrompt(null)} />
      )}
    </>
  );
}
