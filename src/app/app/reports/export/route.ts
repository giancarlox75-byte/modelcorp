import { NextResponse, type NextRequest } from "next/server";
import { getSessionProfile } from "@/lib/supabase/server";
import { isFinanceRole } from "@/lib/finance/types";
import { REPORTS, loadReport, toCsv, type ReportKey } from "@/lib/reports";

export const dynamic = "force-dynamic";
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: NextRequest) {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user || !isFinanceRole(profile?.role)) return new NextResponse("Not allowed", { status: 403 });
  const sp = req.nextUrl.searchParams;
  const key = sp.get("report") as ReportKey;
  if (!REPORTS.some((r) => r.key === key)) return new NextResponse("Unknown report", { status: 400 });
  const to = DATE.test(sp.get("to") ?? "") ? sp.get("to")! : new Date().toISOString().slice(0, 10);
  const from = DATE.test(sp.get("from") ?? "") ? sp.get("from")! : `${to.slice(0, 4)}-01-01`;
  const r = await loadReport(supabase, key, from, to);
  return new NextResponse(toCsv(r), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="modelcorp-${key}-${from}-to-${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
