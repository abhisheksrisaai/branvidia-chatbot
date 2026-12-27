import { requestSession } from "@/server/chat/request-session";
import { analysisStatus } from "@/server/analysis/service";
import { getSavedAnalysis } from "@/server/analysis/history";
import { createReportPdf } from "@/server/reports/pdf";
import { ChatError } from "@/server/chat/store";
import { durableGet, durablePut } from "@/server/storage/durable";
import { errorResponse } from "@/server/security/http";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const session = await requestSession();
    const id = new URL(request.url).searchParams.get("id");
    const report = id ? getSavedAnalysis(session, id) : analysisStatus(session).report;
    if (!report) throw new ChatError("REPORT_NOT_FOUND", "Complete an analysis before downloading its report.", 404);
    const now = Date.now();
    const recent = (durableGet<number[]>("pdf-budget", session.id) || []).filter(time => time > now - 60000);
    if (recent.length >= 5) throw new ChatError("PDF_RATE_LIMIT", "Please wait a minute before exporting another report.", 429);
    durablePut("pdf-budget", session.id, [...recent, now], now + 60000);
    const bytes = await createReportPdf(report);
    return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="branvidia-business-report.pdf"', "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  } catch (error) { return errorResponse(error); }
}
