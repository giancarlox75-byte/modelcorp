import { redirect } from "next/navigation";
import { Side } from "@/components/app/Side";
import { Section } from "@/components/app/Section";
import { Submit } from "@/components/app/Forms";
import { Slot } from "@/components/Slot";
import { getPlan } from "@/config/plans";
import { setPaused } from "@/lib/platform/actions";
import { db, isAdmin, must, requireAccount } from "@/lib/platform/db";
import { credits } from "@/lib/platform/usage";

export default async function WorkLayout({ children }: { children: React.ReactNode }) {
  const { account, user } = await requireAccount();
  if (!account.onboarded_at) redirect("/app/welcome");
  const [chats, c, first] = await Promise.all([must(db().from("chats").select("id, title").eq("account_id", account.id).order("updated_at", { ascending: false }).limit(40)), credits(account), must(db().from("products").select("id").eq("account_id", account.id).limit(1))]);
  return (
    <div className="app">
      <Side chats={chats} admin={isAdmin(user.email)} credits={c} plan={getPlan(account.plan)!.name} sells={first.length > 0 || ["amazon", "shop"].includes(account.trade ?? "")} />
      <main id="main" className="app-main">
        {account.paused && (
          <form action={setPaused} className="paused">
            <input type="hidden" name="paused" value="false" />
            <span>ModelCorp is paused. Chats and routines won&rsquo;t run.</span>
            <Submit>Resume</Submit>
          </form>
        )}
        <Section>
          <Slot>{children}</Slot>
        </Section>
      </main>
    </div>
  );
}
