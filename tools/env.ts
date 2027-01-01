import { ConfigError } from "./errors";

/**
 * Reads required environment variables, reporting every missing one at once.
 *
 * @throws {ConfigError} naming the missing variables. Values never appear in the message.
 */
export function requireEnv<K extends string>(
  names: readonly K[],
  env: Record<string, string | undefined> = process.env,
): Record<K, string> {
  const values = {} as Record<K, string>;
  const missing: K[] = [];

  for (const name of names) {
    const value = env[name]?.trim();
    if (value) {
      values[name] = value;
    } else {
      missing.push(name);
    }
  }

  if (missing.length > 0) {
    throw new ConfigError(`Missing environment variables: ${missing.join(", ")}`, missing);
  }
  return values;
}
