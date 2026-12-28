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
        <h2>Saved in your browser</h2>
        <p>If you type a request on our home page, your browser holds it until you open your first chat. It isn&rsquo;t a cookie, and it isn&rsquo;t sent to us before then.</p>
        <h2>Optional analytics</h2>
        <p>{site.gtmId ? "Analytics loads through Google Tag Manager only after you choose Allow. We remember that choice in your browser. Clear this site's data to be asked again." : "None at the moment. If that changes, we'll ask first."}</p>
        <h2>Browser signals</h2>
        <p>If your browser sends a Global Privacy Control signal, we treat it as a no to analytics and don&rsquo;t ask.</p>
      </PageBody>
    </>
  );
}
