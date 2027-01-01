import { type FormEvent, useEffect, useRef, useState } from "react";
import { ApiRequestError, signIn } from "../lib/client/api";

/**
 * Asks for the access password, once. A native modal dialog, so focus stays inside it and
 * Escape closes it.
 */
export function SignInDialog({
  onSignedIn,
  onClose,
}: {
  onSignedIn: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!password) {
      setError("Enter the access password");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await signIn(password);
      onSignedIn();
    } catch (failure) {
      setError(failure instanceof ApiRequestError ? failure.message : "Something went wrong.");
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="sign-in-title"
      className="card shadow-float text-ink backdrop:bg-ink/40 m-auto w-[min(26rem,calc(100vw-2rem))] p-6 backdrop:backdrop-blur-sm sm:p-8"
    >
      <h2 id="sign-in-title" className="display text-2xl">
        Sign in to analyze
      </h2>
      <p className="text-slate mt-2 leading-relaxed">
        Each analysis uses a paid AI service, so only the owner can run one. Anyone can view the
        sample result.
      </p>
      <form noValidate onSubmit={(event) => void submit(event)} className="mt-6">
        <label htmlFor="access-password" className="mb-1.5 block font-semibold">
          Access password
        </label>
        <input
          id="access-password"
          type="password"
          autoComplete="current-password"
          className="field-input"
          value={password}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "access-password-error" : undefined}
          onChange={(event) => setPassword(event.target.value)}
        />
        {error && (
          <p
            id="access-password-error"
            role="alert"
            className="text-error mt-1.5 text-sm font-medium"
          >
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            className="button button-quiet"
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={busy}>
            Sign in
          </button>
        </div>
      </form>
    </dialog>
  );
}
