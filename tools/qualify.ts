import { type AssessDeps, assessLead, type AssessUsage } from "./assess-lead";
import { InvalidLeadError } from "./errors";
import { fieldErrorsFrom, LeadSchema, type Qualification } from "./schema";
import { scoreLead } from "./score-lead";

/**
 * The whole workflow: validate, assess, score. The Trigger.dev task and the command-line
 * runner both call this, so they cannot drift apart.
 *
 * @param input Untrusted data that should be a lead.
 * @throws {InvalidLeadError} before any model call if the input is not a valid lead.
 */
export async function qualifyLead(
  input: unknown,
  deps: AssessDeps,
): Promise<{ qualification: Qualification; usage: AssessUsage }> {
  const parsed = LeadSchema.safeParse(input);
  if (!parsed.success) {
    throw new InvalidLeadError(fieldErrorsFrom(parsed.error));
  }

  const { assessment, ...usage } = await assessLead(parsed.data, deps);
  return { qualification: scoreLead(assessment), usage };
}
