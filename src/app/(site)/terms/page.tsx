import type { Metadata } from "next";
import { PageIntro, Prose } from "@/components/site/PageIntro";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Terms of use", alternates: { canonical: "/terms" } };

const UPDATED = "December 8, 2026";

export default function Terms() {
  const who = site.legalName ?? site.name;
  return (
    <>
      <PageIntro eyebrow="Legal" title={["Terms of use"]} sub={`Last updated ${UPDATED}`} />
      <Prose>
        <p>These terms apply to your use of this website and the online tools provided by {who} (&quot;we&quot;). By using the site, you agree to them.</p>
        <h2>Designs and estimates are for planning</h2>
        <p>
          3D designs, renderings, AI-generated images and estimates shown on this site or during a consultation are planning tools. They are not a contract, a quote, or a
          guarantee of price, appearance, availability or schedule. The scope, selections and price of any work are set only in a written proposal or contract that you sign.
        </p>
        <h2>Construction work</h2>
        <p>
          Construction is performed by appropriately licensed and insured contractors under a separate written agreement. Structural, electrical, plumbing, code and permit
          decisions are made by licensed professionals, not by our software.
        </p>
        <h2>Your account and content</h2>
        <p>
          You&apos;re responsible for keeping your login secure and for the photos and information you upload. You give us permission to use that content to provide our services
          for your project. Don&apos;t upload anything you don&apos;t have the right to share.
        </p>
        <h2>Acceptable use</h2>
        <p>Don&apos;t misuse the site: no attempts to disrupt it, access other people&apos;s information, or submit false requests.</p>
        <h2>Financing</h2>
        <p>Financing, when offered, is provided by third-party lenders under their own terms and subject to their credit approval. We are not a lender.</p>
        <h2>Disclaimer and limitation of liability</h2>
        <p>
          The website and its tools are provided &quot;as is.&quot; To the extent permitted by law, we are not liable for indirect or consequential damages arising from use of the
          website. Nothing here limits rights you have under a signed contract or under law.
        </p>
        <h2>Changes</h2>
        <p>We may update these terms. The date at the top shows when they last changed.</p>
        {site.email && (
          <p>
            Questions:{" "}
            <a href={`mailto:${site.email}`} className="text-white underline underline-offset-4">
              {site.email}
            </a>
          </p>
        )}
      </Prose>
    </>
  );
}
