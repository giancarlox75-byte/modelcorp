import type { Metadata } from "next";
import { PageIntro, Prose } from "@/components/site/PageIntro";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy policy", alternates: { canonical: "/privacy" } };

const UPDATED = "December 8, 2026";

export default function Privacy() {
  const who = site.legalName ?? site.name;
  return (
    <>
      <PageIntro eyebrow="Legal" title={["Privacy policy"]} sub={`Last updated ${UPDATED}`} />
      <Prose>
        <p>
          This policy explains what information {who} (&quot;we&quot;) collects when you use this website or our services, how we use it, and the choices you have.
        </p>
        <h2>Information we collect</h2>
        <ul>
          <li>
            <strong className="text-white">What you give us.</strong> When you request a consultation or create an account: your name, phone, email, address, details about your
            project, and anything you choose to tell us.
          </li>
          <li>
            <strong className="text-white">Project information.</strong> Photos, measurements, designs, estimates and documents created for your project.
          </li>
          <li>
            <strong className="text-white">How you found us.</strong> The page you first visited, the referring website, and advertising campaign tags or click identifiers in the
            link you followed. This is kept in your browser and sent to us only if you submit a request.
          </li>
          <li>
            <strong className="text-white">Usage information.</strong> Basic technical information such as browser type and pages visited. If we use analytics or advertising
            tags, they may set cookies.
          </li>
        </ul>
        <h2>How we use it</h2>
        <ul>
          <li>To contact you about your request, schedule consultations, and design, quote and manage your project.</li>
          <li>To share necessary project details with the contractors, suppliers and, if you choose, financing providers involved in your project.</li>
          <li>To understand which advertising and marketing brings people to us.</li>
          <li>To operate, secure and improve our website and services, and to meet legal obligations.</li>
        </ul>
        <h2>Calls, texts and email</h2>
        <p>
          If you agree when submitting a request, we may contact you by phone, text message or email about your project. Message and data rates may apply. You can opt out of text
          messages at any time by replying STOP, and out of email by using the unsubscribe link or contacting us.
        </p>
        <h2>Sharing</h2>
        <p>
          We do not sell your personal information. We share it only with service providers who help us run our business (such as hosting, communications and analytics), with
          contractors and suppliers working on your project, with a financing provider if you ask us to, or when required by law.
        </p>
        <h2>Cookies and advertising</h2>
        <p>
          We may use cookies and similar technologies, including tags from advertising and analytics providers such as Google and Meta, to measure how our ads perform. You can
          block or delete cookies in your browser settings, and manage ad personalization in your Google and Meta account settings.
        </p>
        <h2>Keeping it safe</h2>
        <p>We use reasonable safeguards to protect your information. Access to customer records is limited to our team and the people working on your project.</p>
        <h2>Your choices</h2>
        <p>
          You can ask us to access, correct or delete your personal information, subject to records we&apos;re required to keep.
          {site.email ? (
            <>
              {" "}
              Contact us at{" "}
              <a href={`mailto:${site.email}`} className="text-white underline underline-offset-4">
                {site.email}
              </a>
              .
            </>
          ) : (
            " Contact us using the details on this website."
          )}
        </p>
        <h2>Changes</h2>
        <p>We may update this policy. The date at the top shows when it last changed.</p>
      </Prose>
    </>
  );
}
