import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { isFinanceRole } from "@/lib/finance/types";
import { EquipmentView, type EquipmentRow } from "@/components/modernization/EquipmentView";
import { addFromCatalog, postEquipmentCosts, recordInstall, saveEquipment } from "./actions";

export const metadata = { title: "Equipment" };

export default async function EquipmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  const role = profile?.role ?? "customer";
  const staff = ["owner", "admin", "consultant"].includes(role);
  const finance = isFinanceRole(role);

  const { data: list, error } = await supabase.rpc("project_equipment_list", { p_project: id });
  if (error) notFound();
  const { data: proj } = await supabase.from("projects").select("id, name").eq("id", id).maybeSingle();

  let rows = (list ?? []) as EquipmentRow[];
  let products: { id: string; name: string; manufacturer: string | null; category: string }[] = [];
  let contractors: { id: string; business_name: string }[] = [];
  let categories: { key: string; label: string }[] = [];
  if (staff) {
    const [full, prods, subs, cats] = await Promise.all([
      supabase.from("project_equipment").select("*, contractors:installed_by(business_name)").eq("project_id", id).order("created_at"),
      supabase.from("catalog_products").select("id, name, manufacturer, category").eq("active", true).order("name"),
      supabase.from("project_assignments").select("contractor_id, contractors(id, business_name)").eq("project_id", id).neq("status", "declined"),
      supabase.from("service_categories").select("key, label").eq("active", true).order("sort"),
    ]);
    rows = (full.data ?? []) as EquipmentRow[];
    products = (prods.data ?? []) as typeof products;
    contractors = ((subs.data ?? []) as unknown as { contractors: { id: string; business_name: string } | null }[]).flatMap((s) => (s.contractors ? [s.contractors] : []));
    categories = (cats.data ?? []) as typeof categories;
  }

  return (
    <div className="mx-auto max-w-[1200px]">
      <Link href={role === "contractor" ? `/app/jobs/${id}` : `/app/projects/${id}`} className="text-[13px] text-white/45 hover:text-white">
        ← {proj?.name ?? "Project"}
      </Link>
      <div className="mt-6">
        <p className="eyebrow">Equipment & smart home</p>
        <h1 className="display mt-3 text-[clamp(2rem,4vw,3rem)]">Equipment.</h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-white/60">
          {staff
            ? "Everything installed in this home: models, serial numbers, installation status, warranties, manuals and maintenance. Costs stay internal; customers and contractors never see them."
            : role === "contractor"
              ? "Equipment for this job with installation instructions. Record each installation when it's done."
              : "The equipment installed in your home, with warranties and manuals. It stays in your home record after the project."}
        </p>
      </div>
      <div className="mt-10">
        <EquipmentView
          projectId={id}
          rows={rows}
          role={staff ? "staff" : role === "contractor" ? "contractor" : "customer"}
          finance={finance}
          products={products}
          contractors={contractors}
          categories={categories}
          actions={{
            save: saveEquipment.bind(null, id),
            addFromCatalog: addFromCatalog.bind(null, id),
            postCosts: postEquipmentCosts.bind(null, id),
            recordInstall: recordInstall.bind(null, id),
          }}
        />
      </div>
    </div>
  );
}
