/**
 * Error types the callers act on. Each one answers a different question: fix the setup,
 * fix the input, or try again?
 */

/** The app is set up wrongly, for example a missing key or file. Retrying will not help. */
export class ConfigError extends Error {
  override readonly name = "ConfigError";

  constructor(
    message: string,
    readonly missing: readonly string[] = [],
  ) {
    super(message);
  }
}

/** The lead failed validation. Retrying the same input will not help. */
export class InvalidLeadError extends Error {
  override readonly name = "InvalidLeadError";

  constructor(readonly fieldErrors: Record<string, string>) {
    // Field names only: the values are personal data and must stay out of logs.
    super(`Invalid lead fields: ${Object.keys(fieldErrors).join(", ")}`);
  }
}

/** Claude answered, but the answer cannot be used. `retryable` says if asking again may work. */
export class AssessmentError extends Error {
  override readonly name = "AssessmentError";
  readonly retryable: boolean;

  constructor(message: string, options: { retryable: boolean }) {
    super(message);
    this.retryable = options.retryable;
  }
}
