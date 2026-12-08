import type { Metadata } from "next";
import { BookForm } from "@/components/site/BookForm";
import { bookConsultation } from "./actions";
import { site, telHref } from "@/lib/site";
import { ROOM_OPTIONS } from "@/lib/leadOptions";

export const metadata: Metadata = {
  title: "Book a free in-home design consultation",
  description: "A designer comes to your home, measures the room and shows you design ideas in 3D. Free, with no obligation.",
  alternates: { canonical: "/book" },
};

const EXPECT = [
  ["We call you", "to learn about the project and set a time that works."],
  ["A designer visits", "measures the room, photographs it and talks through what you want."],
  ["You see it in 3D", "layouts, finishes and fixtures, changed live while you watch."],
  ["You get a written proposal", "with scope and price, before anything is built."],
];

export default async function BookPage({ searchParams }: { searchParams: Promise<{ room?: string }> }) {
  const { room } = await searchParams;
  const initialRoom = ROOM_OPTIONS.some((o) => o.v === room) ? room : undefined;
  return (
    <div className="mx-auto max-w-[1320px] px-6 pb-32 pt-36 md:px-12 md:pt-44">
      <div className="grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-32">
            <p className="eyebrow">Free in-home consultation</p>
            <h1 className="display mt-6 text-[clamp(2.8rem,6vw,5.2rem)]">
              Let&apos;s design it
              <br />
              <span className="text-mute">together.</span>
            </h1>
            <p className="mt-8 max-w-md text-[17px] leading-relaxed text-white/65">
              Tell us a little about your project. We&apos;ll reach out to schedule a visit with a designer{site.serviceArea ? ` anywhere in ${site.serviceArea}` : ""}.
            </p>
            <ol className="mt-12 space-y-6 border-t border-line pt-8">
              {EXPECT.map(([t, d], i) => (
                <li key={t} className="flex gap-5">
                  <span className="font-mono text-[11px] text-white/35">0{i + 1}</span>
                  <p className="text-[15px] leading-relaxed text-white/55">
                    <span className="text-white">{t}</span> {d}
                  </p>
                </li>
              ))}
            </ol>
            {site.phone && (
              <p className="mt-10 text-[15px] text-white/55">
                Rather call?{" "}
                <a href={telHref(site.phone)} className="text-white underline underline-offset-4">
                  {site.phone}
                </a>
              </p>
            )}
          </div>
        </div>
        <div className="relative lg:col-span-7">
          <BookForm action={bookConsultation} initialRoom={initialRoom} />
        </div>
      </div>
    </div>
  );
}
