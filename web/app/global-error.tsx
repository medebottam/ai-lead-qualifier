"use client";

import "./globals.css";

/** The last resort, for failures in the layout itself. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body>
        <main className="mx-auto max-w-md px-6 py-24">
          <h1 className="text-3xl font-bold">The app stopped working</h1>
          <p className="mt-3">Reload it to carry on.</p>
          <button type="button" className="button button-primary mt-6" onClick={() => retry()}>
            Reload the app
          </button>
        </main>
      </body>
    </html>
  );
}
