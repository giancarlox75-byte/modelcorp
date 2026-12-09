import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { Card, CardHeader, Empty, PageHeader } from "@/components/app/ui";
import { ROOM_LABEL, STATUS_LABEL } from "@/lib/projects/types";
import { categoryLabel } from "@/lib/modernization";

export const metadata = { title: "My home" };

type Rec = {
  projects: { id: string; name: string; room_type: string; status: string; service_categories: string[] | null; property_address: string | null; contract_signed_on: string | null }[];
  equipment: {
    id: string;
    project_id: string;
    project_name: string;
    name: string;
    brand: string | null;
    model: string | null;
    serial_number: string | null;
    location: string | null;
    quantity: number;
    installed_on: string | null;
    warranty_provider: string | null;
    warranty_expires_on: string | null;
    manual_url: string | null;
    maintenance: string | null;
    installer: string | null;
  }[];
  warranty_requests: { id: string; project_id: string; title: string; status: string; created_at: string }[];
};

const day = (d: string | null) => (d ? new Date(d.slice(0, 10) + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : null);

export default async function HomeRecordPage() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  if (profile?.role && profile.role !== "customer") redirect("/app");
  const { data, error } = await supabase.rpc("customer_home_record");
  const rec = (data ?? { projects: [], equipment: [], warranty_requests: [] }) as Rec;
  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
  const empty = !rec.projects.length && !rec.equipment.length;

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader
        eyebrow="My home"
        title="Your home record."
        sub="Every project, installed system, warranty and manual from your work with us, in one place. It's built from your actual projects; nothing here is estimated."
        action={
          <Link href="/app/request" className="inline-flex h-10 items-center rounded-full bg-white px-5 text-[13.5px] font-medium text-black">
            Request a service
          </Link>
        }
      />
      {error && <p className="mt-6 rounded-xl border border-red-400/40 px-4 py-3 text-[13px] text-red-200">Couldn&apos;t load your home record right now.</p>}
      {empty ? (
        <div className="mt-10">
          <Empty title="Nothing on record yet.">Projects, installed equipment and warranties appear here as your work with us progresses.</Empty>
        </div>
      ) : (
        <div className="mt-10 grid items-start gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <Card>
              <CardHeader label={`Installed equipment · ${rec.equipment.length}`} />
              {rec.equipment.length === 0 ? (
                <p className="text-[14px] text-white/50">Installed equipment will be listed here with model numbers, warranties and manuals.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {rec.equipment.map((e) => {
                    const ended = e.warranty_expires_on && e.warranty_expires_on < today;
                    const ending = !ended && e.warranty_expires_on && e.warranty_expires_on <= soon;
                    return (
                      <li key={e.id} className="py-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-3">
                          <p className="text-[15.5px]">
                            {e.name}
                            {e.quantity > 1 && <span className="text-white/50"> × {e.quantity}</span>}
                          </p>
                          <span className="font-mono text-[11px] text-white/40">{e.project_name}</span>
                        </div>
                        <p className="mt-0.5 text-[13px] text-white/55">{[e.brand, e.model, e.location].filter(Boolean).join(" · ")}</p>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-white/50">
                          {e.installed_on && <span>Installed {day(e.installed_on)}{e.installer ? ` by ${e.installer}` : ""}</span>}
                          {e.serial_number && <span>S/N {e.serial_number}</span>}
                          {e.warranty_expires_on && (
                            <span className={ended ? "text-white/35" : ending ? "text-amber-200" : ""}>
                              Warranty {ended ? "ended" : "until"} {day(e.warranty_expires_on)}
                              {e.warranty_provider ? ` · ${e.warranty_provider}` : ""}
                            </span>
                          )}
                          {e.manual_url && (
                            <a href={e.manual_url} target="_blank" rel="noreferrer" className="text-white/80 underline underline-offset-2">
                              Manual
                            </a>
                          )}
                        </div>
                        {e.maintenance && <p className="mt-2 text-[13.5px] text-white/65">{e.maintenance}</p>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
          <div className="space-y-4 lg:col-span-4">
            <Card>
              <CardHeader label="Projects" />
              <ul className="divide-y divide-line">
                {rec.projects.map((p) => (
                  <li key={p.id} className="py-3">
                    <Link href={`/app/projects/${p.id}`} className="text-[14.5px] hover:underline">
                      {p.name}
                    </Link>
                    <p className="mt-0.5 text-[12.5px] text-white/50">
                      {[ROOM_LABEL[p.room_type] ?? p.room_type, STATUS_LABEL[p.status] ?? p.status, p.contract_signed_on && `signed ${day(p.contract_signed_on)}`].filter(Boolean).join(" · ")}
                    </p>
                    {p.service_categories && p.service_categories.length > 0 && <p className="mt-0.5 text-[12px] text-white/40">{p.service_categories.map((c) => categoryLabel(c)).join(", ")}</p>}
                  </li>
                ))}
              </ul>
            </Card>
            {rec.warranty_requests.length > 0 && (
              <Card>
                <CardHeader label="Warranty requests" />
                <ul className="divide-y divide-line">
                  {rec.warranty_requests.map((w) => (
                    <li key={w.id} className="flex justify-between gap-3 py-2.5 text-[14px]">
                      <Link href={`/app/projects/${w.project_id}/progress?tab=warranty`} className="hover:underline">
                        {w.title}
                      </Link>
                      <span className="font-mono text-[11px] text-white/45">{w.status}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
