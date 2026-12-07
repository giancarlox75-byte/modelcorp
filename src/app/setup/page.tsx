import Link from "next/link";
import { Wordmark } from "@/components/ui/Wordmark";
import { integrationStatus } from "@/lib/config";

export const metadata = { title: "Setup" };
export const dynamic = "force-dynamic";

const ITEMS = [
  { k: "supabase", name: "Supabase", need: "Required", vars: ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"], what: "Accounts, database and photo storage. Run supabase/migrations/0001_init.sql in the SQL editor." },
  { k: "anthropic", name: "Anthropic (Claude)", need: "AI analysis", vars: ["ANTHROPIC_API_KEY"], what: "Room photo analysis, recommendations and the design assistant." },
  { k: "imageProvider", name: "Image editing provider", need: "AI redesign", vars: ["IMAGE_PROVIDER", "OPENAI_API_KEY"], what: "Generates redesigned photos and localized edits. Claude doesn’t generate images, so this is a separate service." },
  { k: "stripe", name: "Stripe Connect", need: "Phase 4", vars: ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"], what: "Marketplace payments, contractor payouts and commissions." },
] as const;

export default function SetupPage() {
  const status = integrationStatus();
  return (
    <main className="mx-auto max-w-4xl px-6 py-10 md:px-12">
      <Wordmark className="text-[26px]" />
      <h1 className="display mt-24 text-[clamp(2.6rem,6vw,4.5rem)]">Platform setup</h1>
      <p className="mt-6 max-w-xl text-white/55">
        These services power the app. Add the keys to <code className="font-mono text-white/80">.env.local</code> (or your host&rsquo;s environment
        settings) and restart. Nothing on this page shows secret values.
      </p>
      <ul className="mt-16 divide-y divide-line border-y border-line">
        {ITEMS.map((it) => {
          const ok = status[it.k];
          return (
            <li key={it.k} className="grid gap-4 py-8 md:grid-cols-12">
              <div className="md:col-span-4">
                <p className="text-xl tracking-tight">{it.name}</p>
                <p className="eyebrow mt-2">{it.need}</p>
              </div>
              <div className="md:col-span-6">
                <p className="text-[14px] leading-relaxed text-white/55">{it.what}</p>
                <p className="mt-3 font-mono text-[12px] leading-6 text-white/40">{it.vars.join("  ·  ")}</p>
              </div>
              <div className="md:col-span-2 md:text-right">
                <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px] uppercase tracking-[0.1em] ${ok ? "border-white/40 text-white" : "border-line-strong text-white/40"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-white" : "bg-white/25"}`} />
                  {ok ? "Key set" : "Not set"}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-10 text-[14px] text-white/45">
        Full instructions are in <span className="font-mono text-white/70">README.md</span>. <Link href="/" className="underline underline-offset-4">Back to site</Link>
      </p>
    </main>
  );
}
