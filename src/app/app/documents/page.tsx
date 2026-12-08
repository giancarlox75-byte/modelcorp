import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { signPaths } from "@/lib/jobsite/load";
import { PageHeader } from "@/components/app/ui";
import { DocList, UploadAnywhere, type CenterDoc } from "@/components/portal/DocumentsCenter";
import { DOC_KINDS, DOC_KIND_LABEL, DOC_VISIBILITY } from "@/lib/portal/types";

export const metadata = { title: "Documents" };

const STAFF = ["owner", "admin", "consultant"];
const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ p?: string; kind?: string; vis?: string; q?: string }> }) {
  const sp = await searchParams;
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  if (!STAFF.includes(profile?.role ?? "")) redirect("/app");

  let query = supabase
    .from("documents")
    .select("id, project_id, kind, title, storage_path, visibility, size_bytes, created_at, uploaded_by, projects(name), profiles!documents_uploaded_by_fkey(full_name)")
    .order("created_at", { ascending: false })
    .limit(300);
  if (sp.p && /^[0-9a-f-]{36}$/i.test(sp.p)) query = query.eq("project_id", sp.p);
  if (sp.kind && (DOC_KINDS as readonly string[]).includes(sp.kind)) query = query.eq("kind", sp.kind);
  if (sp.vis && sp.vis in DOC_VISIBILITY) query = query.eq("visibility", sp.vis);
  const q = (sp.q ?? "").trim().slice(0, 80);
  if (q) query = query.or(`title.ilike.%${q.replace(/[%,()*]/g, " ")}%,storage_path.ilike.%${q.replace(/[%,()*]/g, " ")}%`);

  const [{ data, error }, { data: projs }] = await Promise.all([query, supabase.from("projects").select("id, name").neq("status", "cancelled").order("created_at", { ascending: false }).limit(500)]);
  const docs: CenterDoc[] = ((data ?? []) as Record<string, unknown>[]).map((d) => ({
    ...(d as unknown as CenterDoc),
    project_name: one(d.projects as { name: string } | null)?.name ?? "Project",
    uploader: one(d.profiles as { full_name: string | null } | null)?.full_name ?? null,
  }));
  const urls = await signPaths(supabase, docs.map((d) => d.storage_path));
  const projects = (projs ?? []) as { id: string; name: string }[];
  const sel = "h-10 rounded-xl border border-line-strong bg-transparent px-3 text-[13.5px]";

  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader eyebrow="Operations" title="Documents" sub="Every project's contracts, permits, inspections, drawings, receipts and warranties in one place. Internal files are staff only; shared files appear in the homeowner's or contractor's portal." action={<UploadAnywhere userId={user.id} projects={projects} />} />
      <form action="/app/documents" className="mt-8 flex flex-wrap items-end gap-2">
        <input name="q" defaultValue={q} placeholder="Search titles and file names" className={`${sel} min-w-[200px] flex-1`} />
        <select name="p" defaultValue={sp.p ?? ""} className={sel} aria-label="Project">
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select name="kind" defaultValue={sp.kind ?? ""} className={sel} aria-label="Type">
          <option value="">All types</option>
          {DOC_KINDS.map((k) => (
            <option key={k} value={k}>
              {DOC_KIND_LABEL[k]}
            </option>
          ))}
        </select>
        <select name="vis" defaultValue={sp.vis ?? ""} className={sel} aria-label="Who can see it">
          <option value="">Any visibility</option>
          {Object.entries(DOC_VISIBILITY).map(([k, v]) => (
            <option key={k} value={k}>
              {v.l}
            </option>
          ))}
        </select>
        <button className="h-10 rounded-full border border-line-strong px-4 text-[13px] text-white/75 hover:text-white">Filter</button>
      </form>
      {error && <p className="mt-4 text-[13px] text-red-300">Could not load documents: {error.message}</p>}
      <DocList docs={docs} urls={urls} />
      {docs.length === 300 && <p className="mt-3 text-[12px] text-white/40">Showing the newest 300. Narrow the filters to find older files.</p>}
    </div>
  );
}
