import Link from "next/link";
import { getSessionProfile } from "@/lib/supabase/server";
import { isFinanceRole } from "@/lib/finance/types";
import { normalizeProduct, type ProductRow, type SupplierRow } from "@/lib/catalog/types";
import { PageHeader } from "@/components/app/ui";
import { CatalogView } from "@/components/catalog/CatalogView";
import { saveProduct, saveSupplier, setProductActive } from "./actions";

export const metadata = { title: "Catalog" };

export default async function CatalogPage() {
  const { supabase, profile } = await getSessionProfile();
  const role = profile?.role ?? "customer";
  if (!["owner", "admin", "consultant"].includes(role)) {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <h1 className="display text-[2.4rem]">Staff only.</h1>
        <p className="mt-4 text-[15px] text-white/50">The product catalog is managed by the Model Corp. team.</p>
      </div>
    );
  }

  const [products, suppliers] = await Promise.all([
    supabase
      .from("catalog_products")
      .select("id, supplier_id, sku, name, category, manufacturer, description, price_cents, price_unit, price_checked_at, price_source, coverage_sqft, width_m, height_m, depth_m, finish_key, studio_kind, surface_material, image_url, product_url, lead_time_days, active, updated_at, service_category, protocols, ecosystems, install_cost_cents, warranty_months, licensed_trade, manual_url, compatibility_notes")
      .order("name"),
    supabase.from("suppliers").select("id, name, website, contact_name, email, phone, account_number, notes, active").order("name"),
  ]);
  const err = products.error?.message ?? suppliers.error?.message;

  return (
    <div className="mx-auto max-w-[1320px]">
      <PageHeader
        eyebrow="Products"
        title="Catalog"
        sub="The real products Model Corp. sells. Link a product to a 3D studio fixture or finish and the estimate uses its price, with the date it was checked, instead of a planning allowance."
        action={
          <Link href="/app/catalog/paints" className="inline-flex h-10 items-center rounded-full border border-white/20 px-5 text-[13.5px] hover:border-white/60">
            Paint colors →
          </Link>
        }
      />
      {err && <p className="mt-6 rounded-xl border border-red-400/40 px-4 py-3 text-[13px] text-red-200">Couldn&apos;t load the catalog: {err}. If this is a new install, run migration 0005.</p>}
      <div className="mt-10">
        <CatalogView
          products={((products.data ?? []) as ProductRow[]).map(normalizeProduct)}
          suppliers={(suppliers.data ?? []) as SupplierRow[]}
          canEdit={isFinanceRole(role)}
          now={Date.now()}
          actions={{ saveProduct, saveSupplier, setProductActive }}
        />
      </div>
    </div>
  );
}
