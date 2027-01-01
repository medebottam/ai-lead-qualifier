/**
 * One JSON object per line, which Vercel's log viewer can search. Callers pass IDs, codes
 * and statuses only: never lead fields, passwords or keys.
 */
type Fields = Record<string, string | number | boolean | readonly string[] | undefined>;

export const log = {
  info(message: string, fields: Fields): void {
    console.log(JSON.stringify({ level: "info", message, ...fields }));
  },
  error(message: string, fields: Fields): void {
    console.error(JSON.stringify({ level: "error", message, ...fields }));
  },
};
