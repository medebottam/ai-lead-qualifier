import { fieldErrorsFrom, LeadSchema } from "../../../../tools/schema";
import { requireAccess } from "../../../lib/server/auth";
import { handleRequest, json, readJsonBody, RequestError } from "../../../lib/server/http";
import { log } from "../../../lib/server/logger";
import { startQualification } from "../../../lib/server/trigger";

// Far above the largest valid lead in English, and small enough to be harmless.
const MAX_BODY_BYTES = 20_000;

/** Starts an analysis. Answers at once with the run ID; the browser then polls for it. */
export function POST(request: Request): Promise<Response> {
  return handleRequest("POST /api/analyze", async (requestId) => {
    requireAccess(request);

    const parsed = LeadSchema.safeParse(await readJsonBody(request, MAX_BODY_BYTES));
    if (!parsed.success) {
      throw new RequestError("invalid_input", { fieldErrors: fieldErrorsFrom(parsed.error) });
    }

    const runId = await startQualification(parsed.data, requestId);
    log.info("Analysis started", { requestId, runId });
    return json({ runId, requestId }, 202);
  });
}
