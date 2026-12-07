import type { ProjectSummary } from "./types";

/** Project lifecycle, condensed for display. Maps every project_status value. */
export const STAGES = [
  { key: "draft", l: "Draft" },
  { key: "designing", l: "Designing" },
  { key: "design_approved", l: "Approved" },
  { key: "estimate_requested", l: "Estimate" },
  { key: "quoted", l: "Quoted" },
  { key: "contracted", l: "Contracted" },
  { key: "in_progress", l: "Building" },
  { key: "completed", l: "Complete" },
] as const;

export function stageIndex(status: string) {
  const i = STAGES.findIndex((s) => s.key === status);
  return i < 0 ? 0 : i;
}

export interface ReadinessStep {
  key: string;
  label: string;
  done: boolean;
  detail: string;
  /** Not yet available in the platform; shown but not counted. */
  upcoming?: boolean;
}

const REQUIRED = ["room_width", "room_depth", "ceiling_height"];

export function confirmedMeasurements(p: ProjectSummary) {
  return REQUIRED.filter((l) => p.measurements.some((m) => m.label === l && m.source !== "ai_estimate")).length;
}

/** What has been done on a project, in order. Derived only from stored data. */
export function readiness(p: ProjectSummary): ReadinessStep[] {
  const confirmed = confirmedMeasurements(p);
  const anyMeasure = REQUIRED.filter((l) => p.measurements.some((m) => m.label === l)).length;
  return [
    {
      key: "photos",
      label: "Room photos",
      done: p.photoCount > 0,
      detail: p.photoCount ? `${p.photoCount} photo${p.photoCount === 1 ? "" : "s"}${p.inspirationCount ? ` · ${p.inspirationCount} inspiration` : ""}` : "None yet",
    },
    {
      key: "analysis",
      label: "AI room analysis",
      done: p.analysis === "succeeded",
      detail: { none: "Not run", queued: "Queued", running: "Running", succeeded: "Complete", failed: "Last run failed" }[p.analysis],
    },
    {
      key: "measure",
      label: "Measurements confirmed",
      done: confirmed === 3,
      detail: confirmed === 3 ? "Width, length, ceiling" : anyMeasure > confirmed ? `${confirmed} of 3 confirmed · ${anyMeasure - confirmed} AI estimate${anyMeasure - confirmed === 1 ? "" : "s"}` : `${confirmed} of 3`,
    },
    {
      key: "redesign",
      label: "AI redesigns",
      done: p.redesignCount > 0,
      detail: p.redesignCount ? `${p.redesignCount} generated` : "None yet",
    },
    {
      key: "design",
      label: "3D design saved",
      done: p.versionCount > 0,
      detail: p.versionCount ? `${p.versionCount} version${p.versionCount === 1 ? "" : "s"}` : p.room_type === "bathroom" ? "Not started" : "Bathrooms only for now",
      upcoming: p.room_type !== "bathroom" && p.versionCount === 0,
    },
    {
      key: "estimate",
      label: "Preliminary estimate",
      done: Boolean(p.estimate),
      detail: p.estimate ? `${(p.estimate.total_cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })} · ${p.estimate.status.replace(/_/g, " ")}` : "Saved from the 3D studio",
      upcoming: p.room_type !== "bathroom" && !p.estimate,
    },
  ];
}

export function readinessPct(p: ProjectSummary) {
  const steps = readiness(p).filter((s) => !s.upcoming || s.done);
  return Math.round((steps.filter((s) => s.done).length / Math.max(1, steps.length)) * 100);
}

export interface NextStep {
  title: string;
  detail: string;
  cta: string;
  href: string;
}

/** The single most useful thing to do next on a project. */
export function nextStep(p: ProjectSummary): NextStep {
  if (p.photoCount === 0)
    return { title: "Add photos of the room", detail: "Shoot 3–6 photos from the corners and doorway in good light. These drive the analysis and every redesign.", cta: "Add photos", href: `/app/projects/${p.id}` };
  if (p.analysis === "failed") return { title: "Re-run the room analysis", detail: "The last analysis didn't finish. Try again, or use a brighter photo.", cta: "Open analysis", href: `/app/projects/${p.id}` };
  if (p.analysis === "none") return { title: "Run the AI room analysis", detail: "Identifies fixtures, materials, condition and approximate dimensions from your photo.", cta: "Analyze room", href: `/app/projects/${p.id}` };
  if (p.analysis === "queued" || p.analysis === "running") return { title: "Analysis in progress", detail: "Results appear on the project page as soon as they're ready.", cta: "View project", href: `/app/projects/${p.id}` };
  const confirmed = confirmedMeasurements(p);
  if (confirmed < 3)
    return { title: "Confirm your measurements", detail: `${confirmed} of 3 room dimensions are confirmed. AI estimates are a starting point, and plans and estimates need real numbers.`, cta: "Enter measurements", href: `/app/projects/${p.id}` };
  if (p.redesignCount === 0) return { title: "Try your first AI redesign", detail: "Describe the look you want, or paint over one area to change just that part.", cta: "Start redesigning", href: `/app/projects/${p.id}` };
  const studio = `/app/projects/${p.id}/studio`;
  if (p.room_type === "bathroom" && p.versionCount === 0)
    return { title: "Build it in 3D", detail: "Lay out fixtures at your room's real dimensions. Quantities and a preliminary estimate update as you go.", cta: "Open 3D studio", href: studio };
  if (p.room_type === "bathroom" && !p.estimate)
    return { title: "Save a preliminary estimate", detail: "Price your saved design from its quantities. It stays preliminary until a contractor verifies it.", cta: "Open 3D studio", href: studio };
  if (p.room_type === "bathroom") return { title: "Compare design options", detail: "Save alternate layouts as versions and compare their estimates side by side.", cta: "Open 3D studio", href: studio };
  return { title: "Refine your direction", detail: "Compare redesigns side by side and keep iterating.", cta: "Open project", href: `/app/projects/${p.id}` };
}
