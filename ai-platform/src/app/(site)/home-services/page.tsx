import type { Metadata } from "next";
import { Closing, PageBody, PageHead } from "@/components/Page";
import { filmNote, films } from "@/config/films";
import { trades } from "@/config/trades";

export const metadata: Metadata = {
  title: "For plumbers, electricians, cleaners and other home services",
  description: "An assistant that answers your website while you're on a job, books visits, and helps you quote, invoice and follow up.",
  alternates: { canonical: "/home-services" },
};

const day: [string, string][] = [
  ["While you're on a job", "The assistant on your website answers, asks what's wrong and where, and books a visit or takes the details. If it can't wait, it gives out your emergency number."],
  ["In the van", "Say what the job is, and the quote is written. You check it, and the customer accepts it on their phone."],
  ["When it's done", "Turn the quote into an invoice. Customers can pay by card, straight into your own Stripe account."],
  ["When nobody answers", "It shows you quotes that went quiet and invoices that are late, and writes the follow-ups."],
  ["In the morning", "A short report says what's new, what's on today and what to do first."],
  ["At the end of the month", "See which people came from your website, who said yes, and what they paid. All from your own records."],
];

export default function HomeServices() {
  const film = films.find((f) => f.id === "frontdesk")!;
  const home = trades.filter((t) => t.home);
  return (
    <>
      <PageHead title="You're on the job. It answers." intro="ModelCorp runs the office side of a home service business: the questions, visits, quotes, invoices and follow-ups." />
      <PageBody>
        <ul className="films film-one">
          <li>
            <video src={`/films/${film.id}.mp4`} poster={`/films/${film.id}.jpg`} controls muted playsInline preload="none" width={1600} height={900} aria-label={film.name} aria-describedby="film-says" />
            <p id="film-says">{film.says}</p>
          </li>
        </ul>
        <p className="films-note">{filmNote}</p>
        <div className="split">
          <h2>A day with it</h2>
          <dl className="rows">
            {day.map(([t, d]) => (
              <div key={t}>
                <dt>{t}</dt>
                <dd>{d}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="split">
          <h2>Ready for your trade</h2>
          <div>
            <p>Pick your trade when you sign up. You start with visits people can book, first tasks, and what the assistant should ask. You set the prices.</p>
            <dl className="rows">
              {home.map((t) => (
                <div key={t.id}>
                  <dt>{t.name}</dt>
                  <dd>{t.services.map(([name]) => name).join(", ")}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <div className="split">
          <h2>Good to know</h2>
          <ul className="rows">
            <li>It doesn&rsquo;t answer phone calls or text messages yet. It works on your website and through a link you share.</li>
            <li>The assistant answers visitors on Pro and Business. You can set it up and try it on the free plan.</li>
            <li>It&rsquo;s an AI, it says so, and it can be wrong. It never makes up a price: what you haven&rsquo;t told it goes to you.</li>
            <li>It doesn&rsquo;t plan routes, track vans or run payroll.</li>
          </ul>
        </div>
      </PageBody>
      <Closing title="Stop losing jobs while you work." location="home-services" />
    </>
  );
}
