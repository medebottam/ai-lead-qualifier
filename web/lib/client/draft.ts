/**
 * Keeps what has been typed for the life of the browser tab, so a reload or a crashed page
 * does not lose it. The password is never stored. Storage can be unavailable (private
 * browsing, full, blocked); losing the draft is then the only effect.
 */
const KEY = "lead-draft";

export function saveDraft(values: Record<string, string>): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(values));
  } catch {
    // Nothing to do: the draft is a convenience.
  }
}

export function loadDraft(): Record<string, string> {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
    return Object.fromEntries(
      Object.entries(stored ?? {}).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    );
  } catch {
    return {};
  }
}
