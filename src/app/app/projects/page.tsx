import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { loadProjects } from "@/lib/dashboard/queries";
import { ProjectsBrowser } from "@/components/app/ProjectsBrowser";
import { Empty, PageHeader, PrimaryLink } from "@/components/app/ui";

export const metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const { supabase, profile } = await getSessionProfile();
  // Contractors work from bid requests and jobs, not the project list.
  if (profile?.role === "contractor") redirect("/app/jobs");
  const { projects } = await loadProjects(supabase);
  const contractor = profile?.role === "contractor";
  return (
    <div className="mx-auto max-w-[1320px]">
      <PageHeader
        eyebrow={contractor ? "Assigned projects" : "Projects"}
        title={contractor ? "Your assigned work." : "Every room, in one place."}
        action={
          contractor ? undefined : (
            <PrimaryLink href="/app/projects/new" className="hidden md:inline-flex">
              New project
            </PrimaryLink>
          )
        }
      />
      <div className="mt-12">
        {projects.length === 0 ? (
          <Empty
            title={contractor ? "No assigned projects yet" : "No projects yet"}
            action={contractor ? undefined : <PrimaryLink href="/app/projects/new">Create a project</PrimaryLink>}
          >
            {contractor ? "Projects you're invited to or hired on appear here." : "Start with the room you want to change."}
          </Empty>
        ) : (
          <ProjectsBrowser projects={projects} now={Date.now()} />
        )}
      </div>
    </div>
  );
}
