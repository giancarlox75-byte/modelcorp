import type { Metadata } from "next";
import { PageBody, PageHead } from "@/components/Page";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Cookie Policy", description: "The cookies this website uses.", alternates: { canonical: "/cookies" } };

export default function CookiesPage() {
  return (
    <>
      <PageHead title={"Cookie Policy"} intro={"Short, because we use very few."} />
      <PageBody prose>
        <h2>Needed for accounts</h2>
        <p>If you sign in, Supabase sets cookies that keep you signed in. Signing out ends the session.</p>
        <p>If you use the chat on our home page, one cookie remembers which conversation is yours for up to seven days, so that you can carry on with it in your account.</p>
        <p>If you open a friend&rsquo;s invitation, one cookie remembers it for up to 30 days so that you both get your credits. If you sign in with Google, one remembers the plan you chose for an hour.</p>
        <h2>Saved in your browser</h2>
        <p>Small apps made with ModelCorp keep what you save in them in your browser, until you clear this site&rsquo;s data.</p>
        <p>Your browser also keeps a copy of that conversation until you close the tab, and holds a message we couldn&rsquo;t answer until you open your first chat. These aren&rsquo;t cookies.</p>
        <h2>Optional analytics</h2>
        <p>{site.gtmId ? "Analytics loads through Google Tag Manager only after you choose Allow. We remember that choice in your browser. Clear this site's data to be asked again." : "None at the moment. If that changes, we'll ask first."}</p>
        <h2>Browser signals</h2>
        <p>If your browser sends a Global Privacy Control signal, we treat it as a no to analytics and don&rsquo;t ask.</p>
      </PageBody>
    </>
  );
}
