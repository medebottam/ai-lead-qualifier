import { describe, expect, it } from "vitest";
import {
  ApiErrorSchema,
  CRITERIA,
  fieldErrorsFrom,
  LeadSchema,
  RunStateSchema,
} from "../../tools/schema";
import { lead } from "../helpers/fixtures";

describe("LeadSchema", () => {
  it("rejects a lead without name, company or need", () => {
    const result = LeadSchema.safeParse({});

    expect(result.success).toBe(false);
    expect(Object.keys(fieldErrorsFrom(result.error!)).sort()).toEqual(["company", "name", "need"]);
  });

  it("rejects required fields that are only spaces", () => {
    expect(LeadSchema.safeParse({ ...lead, name: "   " }).success).toBe(false);
  });

  it("treats empty optional strings as absent", () => {
    const parsed = LeadSchema.parse({ ...lead, email: "", jobTitle: "  ", companySize: "" });

    expect(parsed.email).toBeUndefined();
    expect(parsed.jobTitle).toBeUndefined();
    expect(parsed.companySize).toBeUndefined();
  });

  it("trims surrounding spaces", () => {
    expect(LeadSchema.parse({ ...lead, name: "  Priya Shah  " }).name).toBe("Priya Shah");
  });

  it("rejects an invalid email with a readable message", () => {
    const result = LeadSchema.safeParse({ ...lead, email: "priya-at-example" });

    expect(fieldErrorsFrom(result.error!)).toEqual({ email: "Enter a valid email address" });
  });

  it.each([
    ["name", 100],
    ["company", 150],
    ["need", 2000],
    ["notes", 2000],
  ])("rejects %s over %i characters", (field, limit) => {
    expect(LeadSchema.safeParse({ ...lead, [field]: "x".repeat(limit) }).success).toBe(true);
    expect(LeadSchema.safeParse({ ...lead, [field]: "x".repeat(limit + 1) }).success).toBe(false);
  });

  it("rejects unknown fields", () => {
    expect(LeadSchema.safeParse({ ...lead, isAdmin: true }).success).toBe(false);
  });

  it("rejects values that are not text", () => {
    expect(LeadSchema.safeParse({ ...lead, name: 42 }).success).toBe(false);
    expect(LeadSchema.safeParse(null).success).toBe(false);
  });
});

describe("shared shapes", () => {
  it("has criteria worth exactly 100 points", () => {
    expect(CRITERIA.reduce((total, criterion) => total + criterion.max, 0)).toBe(100);
  });

  it("accepts the API error shape and rejects unknown codes", () => {
    const error = { code: "invalid_input", message: "Check the form.", requestId: "req_1" };

    expect(ApiErrorSchema.safeParse(error).success).toBe(true);
    expect(ApiErrorSchema.safeParse({ ...error, code: "oops" }).success).toBe(false);
  });

  it("requires a result on a completed run", () => {
    expect(RunStateSchema.safeParse({ status: "completed" }).success).toBe(false);
    expect(RunStateSchema.safeParse({ status: "pending", phase: "queued" }).success).toBe(true);
  });
});
