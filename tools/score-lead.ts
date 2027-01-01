import { type Assessment, CRITERIA, type Qualification, type Verdict } from "./schema";

export const HOT_FROM = 75;
export const WARM_FROM = 50;

function verdictFor(totalScore: number): Verdict {
  if (totalScore >= HOT_FROM) return "hot";
  if (totalScore >= WARM_FROM) return "warm";
  return "cold";
}

/**
 * Adds up the model's scores and picks the verdict. Plain code, so that the same scores
 * always give the same answer.
 */
export function scoreLead(assessment: Assessment): Qualification {
  const criteria = CRITERIA.map(({ id, label, max }) => {
    const { score, reason } = assessment.criteria[id];
    // The API cannot enforce number ranges, so a score outside the rubric is pulled back in.
    return { id, label, max, reason, score: Math.min(max, Math.max(0, Math.round(score))) };
  });

  const totalScore = criteria.reduce((total, criterion) => total + criterion.score, 0);

  return {
    verdict: verdictFor(totalScore),
    totalScore,
    criteria,
    summary: assessment.summary,
    redFlags: assessment.redFlags,
    missingInfo: assessment.missingInfo,
    nextStep: assessment.nextStep,
  };
}
