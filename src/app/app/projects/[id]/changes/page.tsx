import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { signPaths } from "@/lib/jobsite/load";
import { CustomerChangeOrders, type CustomerCO } from "@/components/jobsite/CustomerChangeOrders";

export const metadata = { title: "Change orders" };

export default async function CustomerChangesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await getSessionProfile();
  const { data: project } = await supabase.from("projects").select("id, name").eq("id", id).maybeSingle();
  if (!project) notFound();
  const { data } = await supabase.rpc("customer_change_orders", { p_project: id });
  const orders = ((data ?? []) as CustomerCO[]).map((o) => ({ ...o, customer_price_cents: o.customer_price_cents == null ? null : Number(o.customer_price_cents) }));
  const urls = await signPaths(supabase, orders.flatMap((o) => o.photo_paths ?? []));
  return (
    <div className="mx-auto max-w-[860px]">
      <Link href={`/app/projects/${id}`} className="text-[13px] text-white/45 hover:text-white">
        ← {project.name}
      </Link>
      <div className="mt-6">
        <p className="eyebrow">Change orders</p>
        <h1 className="display mt-4 text-[clamp(2.2rem,4.6vw,3.4rem)]">Changes to your project.</h1>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/50">
          When work outside the signed scope is needed, it&apos;s listed here with its price and any schedule change. Nothing is added to your contract until you approve it.
        </p>
      </div>
      <div className="mt-10">
        <CustomerChangeOrders projectId={id} orders={orders} urls={urls} />
      </div>
    </div>
  );
}
