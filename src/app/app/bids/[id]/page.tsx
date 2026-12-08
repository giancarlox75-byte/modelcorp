import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { FloorPlan } from "@/components/plans/FloorPlan";
import { QuoteForm } from "@/components/bids/QuoteForm";
import { InviteResponse, WithdrawButton } from "@/components/bids/BidControls";
import { DesignSceneSchema } from "@/lib/design/schema";
import { DECOR_KINDS, type DesignScene } from "@/lib/design/types";
import { estimateFromScene } from "@/lib/estimate/scene";
import { MEASUREMENT_LABEL, ROOM_LABEL, SOURCE_LABEL, feetInches } from "@/lib/projects/types";
import { ASSIGNMENT_STATUS, QUOTE_STATUS, type QuoteInput } from "@/lib/bids/types";
import { TRADE_LABEL, money, type Trade } from "@/lib/finance/types";
import { threadHref } from "@/lib/messages";
import { lines } from "@/lib/proposals/types";
import { respondInvite, submitQuote, withdrawQuote } from "../actions";

export const metadata = { title: "Bid request" };

interface Packet {
  assignment: { id: string; status: string; scope: string | null; bid_due_on: string | null; created_at: string; responded_at: string | null };
  contractor: { id: string; name: string } | null;
  project: { id: string; name: string; room_type: string; description: string | null; address: string | null };
  measurements: { label: string; value_m: number; source: "verified" | "manual" | "ai_estimate"; note: string | null }[];
  design: { name: string; scene: unknown; created_at: string } | null;
  quote:
    | (QuoteInput & { id: string; status: string; revision: number; line_items: QuoteInput["items"]; total_cents: number; submitted_at: string | null; decided_at: string | null })
    | null;
}

export default async function BidPacketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, profile } = await getSessionProfile();
  const staff = ["owner", "admin", "consultant"].includes(profile?.role ?? "");
  const { data } = await supabase.rpc("bid_packet", { p_assignment: id });
  if (!data) notFound();
  const p = data as Packet;
  const { data: contractToken } = await supabase.rpc("contract_link_for_contractor", { p_assignment: id });
  const a = p.assignment;
  const q = p.quote;

  const parsed = p.design ? DesignSceneSchema.safeParse(p.design.scene) : null;
  const scene = parsed?.success ? (parsed.data as DesignScene) : null;
  // Quantities only: Model Corp.'s planning prices are never shown to contractors.
  const takeoff = scene ? estimateFromScene(scene).takeoff : null;
  const items = scene ? scene.objects.filter((o) => !DECOR_KINDS.includes(o.kind)) : [];

  const open = a.status === "invited" || a.status === "accepted";
  const canQuote = !staff && open && (!q || !["accepted", "declined"].includes(q.status));
  const fmtDate = (d: string) => new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  const T = ({ k, v }: { k: string; v: string | number | null | undefined }) =>
    v == null || v === 0 ? null : (
      <div className="flex justify-between gap-4 border-b border-line py-2 text-[14px] last:border-b-0">
        <span className="text-white/55">{k}</span>
        <span className="tabular-nums">{v}</span>
      </div>
    );

  return (
    <div className="mx-auto max-w-[1200px]">
      <Link href={staff ? `/app/projects/${p.project.id}/bids` : "/app/bids"} className="text-[13px] text-white/45 hover:text-white">
        ← {staff ? "Bids on this project" : "Bids and jobs"}
      </Link>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow">
            Bid request · {ROOM_LABEL[p.project.room_type] ?? p.project.room_type}
            {staff && p.contractor && ` · ${p.contractor.name} (contractor view)`}
          </p>
          <h1 className="display mt-4 text-[clamp(2.2rem,4.6vw,3.6rem)]">{p.project.name}</h1>
          <p className="mt-3 text-[14px] text-white/55">
            {p.project.address ?? (open ? "Address shared once you agree to bid." : "")}
            {a.bid_due_on && open && <> · Bid due {fmtDate(a.bid_due_on)}</>}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-full border border-line-strong px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.1em] text-white/70">{q ? QUOTE_STATUS[q.status] : ASSIGNMENT_STATUS[a.status]}</span>
          {!staff && (
            <Link href={threadHref(p.project.id)} className="h-10 rounded-full border border-line-strong px-4 text-[13px] leading-10 text-white/80 hover:border-white">
              Message the team
            </Link>
          )}
        </div>
      </div>

      {!staff && a.status === "invited" && (
        <div className="mt-8">
          <InviteResponse accept={respondInvite.bind(null, a.id, true)} decline={respondInvite.bind(null, a.id, false)} />
        </div>
      )}
      {a.status === "active" && (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-400/40 px-5 py-4 text-[14px] text-emerald-100">
          <span>
            Awarded{q?.decided_at ? ` on ${fmtDate(q.decided_at)}` : ""}. {contractToken ? "The homeowner signed the agreement with you." : "The team will message you about scheduling."}
          </span>
          {contractToken && (
            <Link href={`/p/${contractToken}`} className="h-10 rounded-full bg-white px-5 text-[13px] font-medium leading-10 text-black">
              View signed agreement
            </Link>
          )}
        </div>
      )}
      {q?.status === "declined" && <p className="mt-8 rounded-2xl border border-line-strong px-5 py-4 text-[14px] text-white/70">This bid wasn&apos;t selected. Thank you for pricing it.</p>}

      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <section className="rounded-[22px] border border-line p-6">
            <p className="eyebrow">Scope to price</p>
            {lines(a.scope ?? "").length ? (
              <ul className="mt-4 space-y-2 text-[14.5px] leading-relaxed text-white/85">
                {lines(a.scope ?? "").map((l, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="mt-[10px] h-1 w-1 shrink-0 rounded-full bg-white/50" />
                    {l}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[14px] text-white/50">No written scope. Message the team with questions.</p>
            )}
            {p.project.description && <p className="mt-5 border-t border-line pt-4 text-[13.5px] leading-relaxed text-white/55">{p.project.description}</p>}
          </section>

          {scene && (
            <section className="rounded-[22px] border border-line p-6">
              <div className="flex items-baseline justify-between">
                <p className="eyebrow">Floor plan</p>
                <span className="font-mono text-[10.5px] text-white/40">{p.design!.name} · {fmtDate(p.design!.created_at)}</span>
              </div>
              <div className="mt-4 grid place-items-center rounded-2xl bg-white/[0.02] p-4 text-white/80">
                <FloorPlan scene={scene} className="h-auto max-h-[420px] w-full" />
              </div>
              <p className="mt-3 text-[12px] text-white/40">From the 3D design. Verify dimensions on site before ordering.</p>
            </section>
          )}

          {items.length > 0 && (
            <section className="rounded-[22px] border border-line p-6">
              <p className="eyebrow">Fixtures and built-ins in the design</p>
              <ul className="mt-4 divide-y divide-line">
                {items.map((o) => (
                  <li key={o.id} className="flex justify-between gap-4 py-2 text-[14px]">
                    <span className="text-white/80">{o.label}</span>
                    <span className="shrink-0 font-mono text-[12px] text-white/45">
                      {feetInches(o.size[0])} W × {feetInches(o.size[2])} D
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-8 lg:col-span-5">
          <section className="rounded-[22px] border border-line p-6">
            <p className="eyebrow">Measurements</p>
            {p.measurements.length ? (
              <div className="mt-3">
                {p.measurements.map((m, i) => (
                  <div key={i} className="flex items-baseline justify-between gap-4 border-b border-line py-2 text-[14px] last:border-b-0">
                    <span className="text-white/60">{MEASUREMENT_LABEL[m.label] ?? m.label.replace(/_/g, " ")}</span>
                    <span className="text-right">
                      <span className="tabular-nums">{feetInches(Number(m.value_m))}</span>
                      <span className="block font-mono text-[10px] text-white/35">{SOURCE_LABEL[m.source]}</span>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-[14px] text-white/50">No measurements recorded yet.</p>
            )}
          </section>
          {takeoff && (
            <section className="rounded-[22px] border border-line p-6">
              <p className="eyebrow">Quantities from the design</p>
              <div className="mt-3">
                <T k="Floor area" v={`${Math.round(takeoff.floorSqft)} sq ft`} />
                <T k="Room perimeter" v={`${Math.round(takeoff.perimeterFt)} ft`} />
                <T k="Ceiling height" v={scene ? feetInches(scene.room.height) : null} />
                <T k="Wall tile area" v={takeoff.wetWallTileSqft ? `${Math.round(takeoff.wetWallTileSqft)} sq ft` : null} />
                <T k="Paintable wall area" v={`${Math.round(takeoff.paintSqft)} sq ft`} />
                <T k="Baseboard" v={`${Math.round(takeoff.baseboardLf)} lf`} />
                <T k="Cabinetry" v={takeoff.cabinetLf ? `${Math.round(takeoff.cabinetLf)} lf` : null} />
                <T k="Countertop" v={takeoff.counterSqft ? `${Math.round(takeoff.counterSqft)} sq ft` : null} />
                <T k="Fixtures and built-ins" v={takeoff.fixtures} />
              </div>
            </section>
          )}
        </aside>
      </div>

      {(canQuote || q) && (
        <section className="mt-10 rounded-[22px] border border-line bg-ink-2 p-6 md:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <p className="eyebrow">{canQuote ? (q && q.status === "submitted" ? `Your quote · rev. ${q.revision} · submitted` : "Your quote") : "Quote"}</p>
            {q?.submitted_at && <span className="font-mono text-[11px] text-white/40">Submitted {fmtDate(q.submitted_at)}</span>}
          </div>
          {canQuote ? (
            <div className="mt-6">
              <QuoteForm
                initial={q ? { ...q, items: q.line_items } : null}
                submit={submitQuote.bind(null, a.id)}
                submitLabel={q?.status === "submitted" ? "Update quote" : "Submit quote"}
              />
              {q?.status === "submitted" && (
                <div className="mt-4">
                  <WithdrawButton withdraw={withdrawQuote.bind(null, a.id)} />
                </div>
              )}
            </div>
          ) : (
            q && (
              <div className="mt-5">
                <ul className="divide-y divide-line">
                  {q.line_items.map((it, i) => (
                    <li key={i} className="flex justify-between gap-4 py-2 text-[14px]">
                      <span>
                        {it.description}
                        <span className="ml-2 font-mono text-[10.5px] text-white/35">{TRADE_LABEL[(it.trade ?? "general") as Trade] ?? it.trade}</span>
                      </span>
                      <span className="tabular-nums">{money(it.amount_cents, { cents: true })}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-right text-[20px] tabular-nums">{money(q.total_cents, { cents: true })}</p>
              </div>
            )
          )}
        </section>
      )}
    </div>
  );
}
