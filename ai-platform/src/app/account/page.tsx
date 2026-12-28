import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Registered } from "@/components/Registered";
import { PageBody, PageHead } from "@/components/Page";
import { getPlan } from "@/config/plans";
import { signOut } from "@/lib/auth-actions";
import { getSupabase } from "@/lib/supabase";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const supabase = await getSupabase();
  const user = (await supabase?.auth.getUser())?.data.user;
  if (!user) redirect("/login");
  const { welcome } = await searchParams;
  const interest = getPlan(user.user_metadata.plan_interest);
  return (
    <>
      {welcome && <Registered plan={interest?.id ?? "starter"} />}
      <PageHead title={welcome ? "You're in." : "Your account"} intro="ModelCorp is still being built, so there's nothing to set up yet. We'll write to you when your first assessment is ready to run." />
      <PageBody>
        <dl className="rows" style={{ maxWidth: 720 }}>
          <div>
            <dt>Email</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>Plan</dt>
            <dd>Starter, free</dd>
          </div>
          {interest && interest.price.monthly > 0 && (
            <div>
              <dt>Interested in</dt>
              <dd>{interest.name}. You haven&rsquo;t been charged.</dd>
            </div>
          )}
        </dl>
        <form action={signOut} style={{ marginTop: 32 }}>
          <button type="submit" className="btn btn-line">
            Sign out
          </button>
        </form>
      </PageBody>
    </>
  );
}
