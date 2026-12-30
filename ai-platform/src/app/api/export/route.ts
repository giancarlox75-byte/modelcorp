import { db, getSession, must } from "@/lib/platform/db";

const tables = ["projects", "chats", "messages", "memories", "documents", "routines", "activity", "usage", "contacts", "products", "tasks", "invoices", "entries", "files", "sites", "document_versions", "payments", "services", "bookings", "findings", "reports", "competitors", "competitor_changes", "repeats", "app_data", "outbox", "assistants", "assist_chats", "mail_stops", "referrals", "credit_grants"] as const;

/** Everything the account holds, as one JSON file. */
export async function GET() {
  const session = await getSession();
  if (!session) return new Response(null, { status: 401 });
  if (session.role !== "owner") return new Response("Only the owner can export the workspace.", { status: 403 });
  const id = session.account.id;
  const out: Record<string, unknown> = { exported_at: new Date().toISOString(), workspace: { name: session.account.name, use_case: session.account.use_case, goals: session.account.goals, profile: session.account.profile, currency: session.account.currency, business_details: session.account.business_details, pay_details: session.account.pay_details, booking_page: session.account.booking_slug, booking_hours: session.account.booking_hours, plan: session.account.plan, created_at: session.account.created_at } };
  for (const t of tables) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const page = await must(db().from(t).select("*").eq("account_id", id).order(t === "messages" ? "seq" : "created_at").range(from, from + 999));
      rows.push(...page);
      if (page.length < 1000) break;
    }
    out[t] = rows;
  }
  out.connections = await must(db().from("connections").select("name, url, status, permission, created_at").eq("account_id", id));
  return new Response(JSON.stringify(out, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="modelcorp-export.json"', "Cache-Control": "no-store" } });
}
