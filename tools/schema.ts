/**
 * The only definition of the data that moves through the app: the lead going in, the
 * qualification coming out, and the errors in between.
 *
 * The web app imports this file too, so it must stay free of Node and SDK imports.
 */
import { z } from "zod";

/** The scoring rubric's numbers. `workflows/qualify-lead.md` explains them to the model. */
export const CRITERIA = [
  { id: "need", label: "Need and pain", max: 30 },
  { id: "budget", label: "Budget", max: 25 },
  { id: "authority", label: "Decision authority", max: 20 },
  { id: "timeline", label: "Timeline", max: 15 },
  { id: "fit", label: "Company fit", max: 10 },
] as const;

export type CriterionId = (typeof CRITERIA)[number]["id"];

export const COMPANY_SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"] as const;

// Length limits keep one request from running up a large model bill.
const requiredText = (label: string, max: number) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`);

// HTML forms send "" for a field left blank, which means the same as not sending it.
const blankToUndefined = (value: string) => (value === "" ? undefined : value);

const optionalText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer`)
    .transform(blankToUndefined)
    .optional();

export const LeadSchema = z.strictObject({
  name: requiredText("Name", 100),
  company: requiredText("Company", 150),
  need: requiredText("What they need", 2000),
  email: z
    .string()
    .trim()
    .max(200, "Email must be 200 characters or fewer")
    .refine(
      (value) => value === "" || z.email().safeParse(value).success,
      "Enter a valid email address",
    )
    .transform(blankToUndefined)
    .optional(),
  jobTitle: optionalText("Job title", 100),
  companySize: z
    .enum(["", ...COMPANY_SIZES])
    .transform((value) => (value === "" ? undefined : value))
    .optional(),
  industry: optionalText("Industry", 100),
  budget: optionalText("Budget", 100),
  timeline: optionalText("Timeline", 100),
  leadSource: optionalText("Lead source", 100),
  notes: optionalText("Notes", 2000),
});

export type Lead = z.infer<typeof LeadSchema>;

const criterionAssessment = z.object({ score: z.number(), reason: z.string() });

/**
 * What the model returns. Every criterion is a named key, so the model cannot skip one.
 * Score ranges are enforced in code (`score-lead.ts`) because the API ignores them.
 */
export const AssessmentSchema = z.object({
  criteria: z.object({
    need: criterionAssessment,
    budget: criterionAssessment,
    authority: criterionAssessment,
    timeline: criterionAssessment,
    fit: criterionAssessment,
  }),
  summary: z.string(),
  redFlags: z.array(z.string()),
  missingInfo: z.array(z.string()),
  nextStep: z.string(),
});

export type Assessment = z.infer<typeof AssessmentSchema>;

export const VerdictSchema = z.enum(["hot", "warm", "cold"]);
export type Verdict = z.infer<typeof VerdictSchema>;

/** The finished result shown to the user. */
export const QualificationSchema = z.object({
  verdict: VerdictSchema,
  totalScore: z.number().int().min(0).max(100),
  criteria: z.array(
    z.object({
      id: z.enum(CRITERIA.map((criterion) => criterion.id)),
      label: z.string(),
      score: z.number().int().min(0),
      max: z.number().int().positive(),
      reason: z.string(),
    }),
  ),
  summary: z.string(),
  redFlags: z.array(z.string()),
  missingInfo: z.array(z.string()),
  nextStep: z.string(),
});

export type Qualification = z.infer<typeof QualificationSchema>;

export const ErrorCodeSchema = z.enum([
  "invalid_input",
  "unauthorized",
  "payload_too_large",
  "not_found",
  "not_configured",
  "upstream_unavailable",
  "internal_error",
]);

export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

/** Every failed API response has this shape. `message` is safe to show to users. */
export const ApiErrorSchema = z.object({
  code: ErrorCodeSchema,
  message: z.string(),
  requestId: z.string(),
  fieldErrors: z.record(z.string(), z.string()).optional(),
});

export type ApiError = z.infer<typeof ApiErrorSchema>;

/** Where a qualification run has got to, as the browser sees it. */
export const RunStateSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("pending"), phase: z.enum(["queued", "running"]) }),
  z.object({ status: z.literal("completed"), result: QualificationSchema }),
  z.object({ status: z.literal("failed"), message: z.string() }),
]);

export type RunState = z.infer<typeof RunStateSchema>;

/** Turns a validation error into one message per field, ready to show beside form inputs. */
export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path.join(".") || "form";
    // The first message for a field is the most useful one.
    fieldErrors[field] ??= issue.message;
  }
  return fieldErrors;
}
