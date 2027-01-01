import { describe, expect, it } from "vitest";
import { QualificationSchema } from "../../tools/schema";
import { scoreLead } from "../../tools/score-lead";
import { assessmentWith } from "../helpers/fixtures";

describe("scoreLead", () => {
  it.each([
    [[30, 25, 20, 0, 0], 75, "hot"],
    [[30, 25, 19, 0, 0], 74, "warm"],
    [[30, 20, 0, 0, 0], 50, "warm"],
    [[30, 19, 0, 0, 0], 49, "cold"],
    [[30, 25, 20, 15, 10], 100, "hot"],
    [[0, 0, 0, 0, 0], 0, "cold"],
  ] as const)("scores %j as %i (%s)", (scores, total, verdict) => {
    const result = scoreLead(assessmentWith([...scores]));

    expect(result.totalScore).toBe(total);
    expect(result.verdict).toBe(verdict);
  });

  it("clamps scores below 0 and above the maximum", () => {
    const result = scoreLead(assessmentWith([999, -5, 20, 15, 10]));

    expect(result.criteria.map((criterion) => criterion.score)).toEqual([30, 0, 20, 15, 10]);
    expect(result.totalScore).toBe(75);
  });

  it("rounds fractional scores to whole points", () => {
    expect(scoreLead(assessmentWith([10.6, 0, 0, 0, 0])).totalScore).toBe(11);
  });

  it("returns the criteria in rubric order with labels and maximums", () => {
    const result = scoreLead(assessmentWith([1, 2, 3, 4, 5]));

    expect(result.criteria.map(({ id, max }) => [id, max])).toEqual([
      ["need", 30],
      ["budget", 25],
      ["authority", 20],
      ["timeline", 15],
      ["fit", 10],
    ]);
    expect(QualificationSchema.parse(result)).toEqual(result);
  });
});
