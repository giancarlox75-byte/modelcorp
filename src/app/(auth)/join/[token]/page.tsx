import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { integrations } from "@/lib/config";
import { AcceptInvite } from "./AcceptInvite";

export const metadata = { title: "Contractor invitation", robots: { index: false } };

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ok = /^[0-9a-f]{32,80}$/.test(token);
  type Info = { business_name: string | null; valid: boolean; accepted: boolean };
  let info: Info | null = null as Info | null;
  let signedIn = false;
  if (ok && integrations.supabase()) {
    const supabase = await createClient();
    const [{ data }, { data: auth }] = await Promise.all([supabase.rpc("contractor_invite_info", { p_token: token }), supabase.auth.getUser()]);
    info = data as Info | null;
    signedIn = !!auth.user;
  }

  if (!info || !info.valid) {
    return (
      <div className="space-y-5">
        <h1 className="display text-5xl">{info?.accepted ? "Already accepted." : "Link expired."}</h1>
        <p className="text-white/55">{info?.accepted ? "This invitation has been used. Sign in with the login you created." : "This invitation link isn't valid anymore. Ask your Model Corp. contact for a new one."}</p>
        <Link href="/login" className="inline-block underline underline-offset-4">
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <p className="eyebrow">Contractor portal</p>
      <h1 className="display text-5xl">You&apos;re invited.</h1>
      <p className="text-white/60">
        Model Corp. invited <span className="text-white">{info.business_name}</span> to its contractor portal: assigned jobs, tasks, daily reports, change orders and invoices, from your phone.
      </p>
      {signedIn ? (
        <AcceptInvite token={token} />
      ) : (
        <div className="space-y-3">
          <Link href={`/signup?invite=${token}`} className="flex h-12 items-center justify-center rounded-full bg-white text-[15px] font-medium text-black">
            Create your login
          </Link>
          <Link href={`/login?next=${encodeURIComponent(`/join/${token}`)}`} className="flex h-12 items-center justify-center rounded-full border border-white/25 text-[15px]">
            I already have a login
          </Link>
        </div>
      )}
      <p className="text-[12.5px] text-white/40">Your account is reviewed before you&apos;re assigned work. You&apos;ll upload your license and insurance in the portal.</p>
    </div>
  );
}
