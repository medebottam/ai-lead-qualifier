import type { Qualification } from "../../tools/schema";

/**
 * A real result for a made-up lead (tests/leads/warm.json), shown without a password or a
 * model call. A warm lead is used because it shows every part of the result.
 */
export const sampleResult: Qualification = {
  verdict: "warm",
  totalScore: 61,
  criteria: [
    {
      id: "need",
      label: "Need and pain",
      max: 30,
      score: 23,
      reason:
        'Tom describes two repetitive manual tasks, chasing clients for documents and sorting their emails, which automation could plausibly address. They say these take "a lot of time" but give no hours, volume or cost.',
    },
    {
      id: "budget",
      label: "Budget",
      max: 25,
      score: 12,
      reason:
        'The budget is not decided, with "maybe a few thousand if the case is good". This could fund a small pilot, but it is tentative and depends on a business case.',
    },
    {
      id: "authority",
      label: "Decision authority",
      max: 20,
      score: 10,
      reason:
        "Tom is the Operations Manager, so a relevant contact and likely influencer. The notes say the two partners must approve any spend.",
    },
    {
      id: "timeline",
      label: "Timeline",
      max: 15,
      score: 7,
      reason:
        '"Sometime in the next six months" has no firm start date and may fall beyond three months.',
    },
    {
      id: "fit",
      label: "Company fit",
      max: 10,
      score: 9,
      reason:
        "An accounting business with 11 to 50 people and recurring document and email work. The volume of that work is not stated.",
    },
  ],
  summary:
    "Tom Becker is the Operations Manager at Brightpath Accounting and is exploring whether AI can reduce time spent chasing client documents and sorting emails. The problem and company fit are promising, but budget, timing and partner approval are still open.",
  redFlags: [
    "Spend needs approval from two partners who are not yet involved.",
    "The budget is undecided and conditional on the case being good.",
  ],
  missingInfo: [
    "How many hours a week go on chasing documents and sorting emails, and who does it?",
    "Which email, document storage and accounting tools are in use?",
    "What would the two partners need to see to approve the spend?",
    "What budget could be approved for a first pilot?",
    "Is there a busy period the solution should be ready for?",
  ],
  nextStep:
    "Book a 30 minute discovery call with Tom to measure the time spent on document chasing and email sorting, and ask them to invite at least one partner so a small pilot can be discussed with an approver.",
};

/** The sample's next step, shortened to fit the small previews on the page. */
export const SAMPLE_NEXT_STEP =
  "Book a 30 minute discovery call with Tom and ask them to invite a partner.";
