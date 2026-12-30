"use client";

import Link from "next/link";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { Logo } from "../Logo";
import { hues, type IconName } from "../app/Icon";
import { offered } from "@/config/connectors";
import { getPlan, usd } from "@/config/plans";

type Offer = { title: string; hue: IconName; line: string; pic: ReactNode; ask?: string; href?: string };

const offers: Offer[] = [
  {
    title: "Quotes and invoices",
    hue: "money",
    line: "Say what the job is. Your customer accepts from their phone.",
    ask: "Write a quote for a customer: ",
    pic: (
      <>
        <p><b>Quote 0012</b><i>Accepted</i></p>
        <p><span>Two oak shelves</span><span>$480</span></p>
        <p><span>Delivery</span><span>$40</span></p>
      </>
    ),
  },
  {
    title: "Leads while you work",
    hue: "assistant",
    line: "An assistant on your website answers, asks and books.",
    href: "/website-assistant",
    pic: (
      <>
        <p><b>New lead</b><span>Ready now</span></p>
        <p><span>Clean every two weeks</span></p>
        <p><span>First visit</span><span>Thu 1:00</span></p>
      </>
    ),
  },
  {
    title: "Get paid by card",
    hue: "checkup",
    line: "Straight into your own Stripe account. We take no cut.",
    href: "/platform/office",
    pic: (
      <>
        <p><b>Invoice 0012</b><span>$520</span></p>
        <em>Pay by card</em>
      </>
    ),
  },
  {
    title: "Online booking",
    hue: "bookings",
    line: "People pick a free time by themselves, day or night.",
    href: "/platform/office",
    pic: (
      <>
        <p><b>Thursday</b><span>Home visit</span></p>
        <div className="slots-pic"><s>9:00</s><s>10:30</s><s data-on>1:00</s><s>2:30</s></div>
      </>
    ),
  },
  {
    title: "A website that's live",
    hue: "projects",
    line: "Written, designed and online once you approve it.",
    ask: "Write a one-page website for my business: ",
    pic: (
      <>
        <p><span>www.your-business.com</span></p>
        <strong>Shelves that fit your wall.</strong>
        <s data-on>Ask for a price</s>
      </>
    ),
  },
  {
    title: "Nobody forgotten",
    hue: "customers",
    line: "Customers, tasks and follow-ups, kept up to date for you.",
    ask: "Help me follow up with customers who went quiet: ",
    pic: (
      <>
        <p><b>Today</b><span>3 to do</span></p>
        <p><span>Call Ana about delivery</span></p>
        <p><span>Quote 0009 has no answer yet</span></p>
      </>
    ),
  },
  {
    title: "Selling on Amazon",
    hue: "products",
    line: "Start with FBA, know your profit, and reorder in time.",
    href: "/amazon-fba",
    pic: (
      <>
        <p><b>Bamboo lunch box</b><span>Selling</span></p>
        <p><span>Left from one sale</span><span>$8.19</span></p>
        <p><span>Order more by</span><span>May 4</span></p>
      </>
    ),
  },
  {
    title: "Answers with sources",
    hue: "research",
    line: "Competitors, prices and ideas, looked up on the web.",
    href: "/platform/research",
    pic: (
      <>
        <p><b>Is it worth starting?</b></p>
        <p><span>Who already does it</span><span>4 links</span></p>
        <p><span>What they charge</span><span>6 links</span></p>
      </>
    ),
  },
  {
    title: "Works in your apps",
    hue: "connections",
    line: "Connect the ones you use and choose what each allows.",
    href: "/platform/connect",
    pic: <div className="slots-pic">{offered.slice(0, 6).map((c) => <Logo key={c.id} id={c.id} small />)}</div>,
  },
  {
    title: "Nothing without your yes",
    hue: "today",
    line: "It shows you every email and change before it happens.",
    href: "/platform/execution",
    pic: (
      <>
        <p><b>Send this email to Ana?</b></p>
        <div className="slots-pic"><s data-on>Approve</s><s>Decline</s></div>
      </>
    ),
  },
];

/** A short sideways look at what ModelCorp does. Some cards start a chat, the others lead to more. */
export function Offers({ onAsk }: { onAsk?: (text: string) => void }) {
  const row = useRef<HTMLUListElement>(null);
  const move = (by: number) => row.current?.scrollBy({ left: by * Math.min(row.current.clientWidth * 0.8, 900), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  const pro = getPlan("pro")!;
  return (
    <section className="offers" aria-labelledby="offers">
      <div className="offers-head">
        <h2 id="offers">What it does for you</h2>
        <div>
          <button type="button" className="btn btn-line" aria-label="Back" onClick={() => move(-1)}>
            <Arrow back />
          </button>
          <button type="button" className="btn btn-line" aria-label="More" onClick={() => move(1)}>
            <Arrow />
          </button>
        </div>
      </div>
      <ul className="offers-row" ref={row} tabIndex={0} aria-label="What ModelCorp does">
        {offers.map((o) => (
          <li key={o.title} style={{ "--hue": hues[o.hue] } as CSSProperties}>
            <div className="offer-pic" aria-hidden>
              <div>{o.pic}</div>
            </div>
            <h3>{o.title}</h3>
            <p>{o.line}</p>
            {o.ask && onAsk ? (
              <button type="button" className="textlink" onClick={() => onAsk(o.ask!)}>
                Try it in the chat
              </button>
            ) : (
              <Link href={o.href ?? "/platform"} className="textlink">
                See how
              </Link>
            )}
          </li>
        ))}
      </ul>
      <p className="offers-end">
        Free to start, no card. {pro.name} is {usd(pro.price.monthly)} a month when you need more. <Link href="/pricing" className="textlink">See prices</Link>
        <span>Pictures show made-up examples.</span>
      </p>
    </section>
  );
}

const Arrow = ({ back }: { back?: boolean }) => (
  <svg width="16" height="12" viewBox="0 0 16 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden style={back ? { transform: "scaleX(-1)" } : undefined}>
    <path d="M0 6h14M9 1l5 5-5 5" />
  </svg>
);
