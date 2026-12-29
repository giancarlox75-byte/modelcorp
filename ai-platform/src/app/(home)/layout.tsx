import { Analytics } from "@/components/Analytics";

/** The front page is the app itself, so it has the app's sidebar instead of the site's header and footer. */
export default function HomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Analytics />
    </>
  );
}
