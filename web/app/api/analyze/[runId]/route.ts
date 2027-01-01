import { requireAccess } from "../../../../lib/server/auth";
import { handleRequest, json } from "../../../../lib/server/http";
import { getRunState } from "../../../../lib/server/trigger";

/** Reports whether an analysis is still running, finished or failed. */
export function GET(
  request: Request,
  { params }: { params: Promise<{ runId: string }> },
): Promise<Response> {
  return handleRequest("GET /api/analyze/[runId]", async () => {
    requireAccess(request);
    const { runId } = await params;
    return json(await getRunState(runId));
  });
}
