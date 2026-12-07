import Link from "next/link";
import { getSessionProfile } from "@/lib/supabase/server";
import { ROOM_LABEL, STATUS_LABEL, budgetLabel, type ProjectRow } from "@/lib/projects/types";

export const metadata = { title: "Projects" };

type ProjectWithPhotos = ProjectRow & { photos: { storage_path: string; kind: string; created_at: string }[] };

export default async function Dashboard() {
  const { supabase, profile } = await getSessionProfile();
  const { data, error } = await supabase
    .from("projects")
    .select("*, photos(storage_path, kind, created_at)")
    .order("updated_at", { ascending: false });
  const projects = (data ?? []) as ProjectWithPhotos[];

  // One signed cover image per project (first "existing" photo)
  const coverPaths = projects
    .map((p) => ({ id: p.id, path: p.photos?.filter((x) => x.kind === "existing").sort((a, b) => a.created_at.localeCompare(b.created_at))[0]?.storage_path }))
    .filter((c): c is { id: string; path: string } => Boolean(c.path));
  const covers = new Map<string, string>();
  if (coverPaths.length) {
    const { data: signed } = await supabase.storage.from("project-media").createSignedUrls(coverPaths.map((c) => c.path), 3600);
    signed?.forEach((s, i) => s.signedUrl && covers.set(coverPaths[i].id, s.signedUrl));
  }

  const firstName = profile?.full_name?.split(" ")[0];

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1 className="display mt-4 text-[clamp(2.4rem,5vw,4rem)]">{firstName ? `Hello, ${firstName}.` : "Your projects"}</h1>
        </div>
        <Link href="/app/projects/new" className="hidden h-12 items-center rounded-full bg-white px-6 text-[14px] font-medium text-black md:inline-flex">
          New project
        </Link>
      </div>

      {error && <p className="mt-10 text-red-300">Could not load projects: {error.message}</p>}

      {!error && projects.length === 0 && (
        <div className="mt-16 rounded-[24px] border border-dashed border-line-strong px-8 py-24 text-center">
          <p className="text-2xl tracking-tight">No projects yet.</p>
          <p className="mx-auto mt-3 max-w-sm text-white/50">
            Start with the room you want to change. You&rsquo;ll need a few photos and, if you have them, rough measurements.
          </p>
          <Link href="/app/projects/new" className="mt-10 inline-flex h-12 items-center rounded-full bg-white px-6 text-[14px] font-medium text-black">
            Create your first project
          </Link>
        </div>
      )}

      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => (
          <Link key={p.id} href={`/app/projects/${p.id}`} className="group overflow-hidden rounded-[20px] border border-line bg-ink-2 transition-colors hover:border-line-strong">
            <div className="relative aspect-[4/3] bg-ink-3">
              {covers.get(p.id) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={covers.get(p.id)} alt="" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
              ) : (
                <div className="gridlines absolute inset-0 grid place-items-center">
                  <span className="eyebrow">No photos yet</span>
                </div>
              )}
            </div>
            <div className="p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="truncate text-[17px] tracking-tight">{p.name}</p>
                <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.1em] text-white/45">{STATUS_LABEL[p.status] ?? p.status}</span>
              </div>
              <p className="mt-2 text-[13px] text-white/45">
                {ROOM_LABEL[p.room_type]} · {budgetLabel(p.budget_min, p.budget_max)}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
