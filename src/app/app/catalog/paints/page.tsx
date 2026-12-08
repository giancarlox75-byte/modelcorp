import Link from "next/link";
import { getSessionProfile } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/ui";
import { PaintLibrary } from "@/components/catalog/PaintLibrary";
import { PAINT_COLUMNS, type PaintColorRow } from "@/lib/design/paints";
import { deletePaint, importPaints, savePaint, setPaintActive } from "./actions";

export const metadata = { title: "Paint colors" };

export default async function PaintsPage() {
  const { supabase, profile } = await getSessionProfile();
  const role = profile?.role ?? "customer";
  if (!["owner", "admin", "consultant"].includes(role)) {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <h1 className="display text-[2.4rem]">Staff only.</h1>
      </div>
    );
  }
  const { data, error } = await supabase.from("paint_colors").select(PAINT_COLUMNS).order("brand").order("name");
  return (
    <div className="mx-auto max-w-[1320px]">
      <Link href="/app/catalog" className="text-[13px] text-white/45 hover:text-white">
        ← Catalog
      </Link>
      <div className="mt-6">
        <PageHeader
          eyebrow="Paint colors"
          title="Real paint, on the walls."
          sub="Add the brand colors you offer and they appear in the 3D studio, the AI assistant and the design record. Copy the code, name and hex from the manufacturer's own color page and keep the link, so every color is traceable. Screens vary: customers should confirm with a physical sample before painting."
        />
      </div>
      {error && <p className="mt-6 rounded-xl border border-red-400/40 px-4 py-3 text-[13px] text-red-200">Couldn&apos;t load paint colors. If this is a new install, run migration 0013.</p>}
      <div className="mt-10">
        <PaintLibrary paints={(data ?? []) as PaintColorRow[]} canEdit={role === "owner" || role === "admin"} actions={{ save: savePaint, importRows: importPaints, setActive: setPaintActive, remove: deletePaint }} />
      </div>
    </div>
  );
}
