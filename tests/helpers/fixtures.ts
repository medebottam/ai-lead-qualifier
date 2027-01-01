import type { Assessment, Lead } from "../../tools/schema";

export const lead: Lead = {
  name: "Priya Shah",
  company: "Northwind Logistics",
  need: "We retype hundreds of delivery notes into our billing system every week.",
};

type Scores = [need: number, budget: number, authority: number, timeline: number, fit: number];

/** An assessment with the given scores, for tests that only care about the numbers. */
export function assessmentWith([need, budget, authority, timeline, fit]: Scores): Assessment {
  const of = (score: number) => ({ score, reason: "Because the lead said so." });
  return {
    criteria: {
      need: of(need),
      budget: of(budget),
      authority: of(authority),
      timeline: of(timeline),
      fit: of(fit),
    },
    summary: "A logistics firm with a manual data entry problem.",
    redFlags: [],
    missingInfo: ["Who signs off the budget?"],
    nextStep: "Book a 30 minute discovery call.",
  };
}
