import { NewProjectForm } from "./NewProjectForm";

export const metadata = { title: "New project" };

export default function NewProjectPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <p className="eyebrow">New project</p>
      <h1 className="display mt-4 text-[clamp(2.4rem,5vw,4rem)]">Tell us about the room.</h1>
      <p className="mt-5 max-w-lg text-white/50">You&rsquo;ll add photos on the next screen.</p>
      <div className="mt-16">
        <NewProjectForm />
      </div>
    </div>
  );
}
