import type { Metadata } from "next";
import { Closing, PageBody, PageHead } from "@/components/Page";
import { filmNote, films } from "@/config/films";

export const metadata: Metadata = { title: "Videos", description: "Short films of ModelCorp at work: starting a business, answering customers, quotes, online booking, small apps and slides.", alternates: { canonical: "/videos" } };

export default function VideosPage() {
  return (
    <>
      <PageHead title={"Watch it work."} intro={"Seven short films, under half a minute each."} />
      <PageBody>
        <ul className="films">
          {films.map((f) => (
            <li key={f.id} id={f.id}>
              <video src={`/films/${f.id}.mp4`} poster={`/films/${f.id}.jpg`} controls muted playsInline preload="none" width={1600} height={900} aria-label={f.name} aria-describedby={`${f.id}-says`} />
              <h2>{f.name}</h2>
              <p id={`${f.id}-says`}>{f.says}</p>
            </li>
          ))}
        </ul>
        <p className="films-note">{filmNote}</p>
      </PageBody>
      <Closing location="videos" />
    </>
  );
}
