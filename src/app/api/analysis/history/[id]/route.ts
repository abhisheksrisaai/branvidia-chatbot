import { requestSession } from "@/server/chat/request-session";
import { getSavedAnalysis } from "@/server/analysis/history";
import { deleteAnalysisVersion } from "@/server/analysis/service";
import { assertSameOrigin, errorResponse } from "@/server/security/http";
export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, context: Context) {
  try {
    return Response.json(
      {
        report: getSavedAnalysis(
          await requestSession(),
          (await context.params).id,
        ),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    deleteAnalysisVersion(await requestSession(), (await context.params).id);
    return Response.json(
      { deleted: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
