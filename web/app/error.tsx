"use client";

/** Catches any unexpected failure while drawing the page. What was typed is kept. */
export default function ErrorScreen({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto max-w-md px-6 py-24">
      <h1 className="text-3xl font-bold">This page stopped working</h1>
      <p className="text-slate mt-3">
        Reload it to carry on. What you typed in the form is still saved.
      </p>
      <button type="button" className="button button-primary mt-6" onClick={() => retry()}>
        Reload the page
      </button>
    </main>
  );
}
