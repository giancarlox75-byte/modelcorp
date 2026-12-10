import Link from "next/link";
import { Wordmark } from "@/components/ui/Wordmark";
import { site, telHref } from "@/lib/site";

const COLS: [string, [string, string][]][] = [
  ["Services", [["Kitchens", "/remodeling/kitchens"], ["Bathrooms", "/remodeling/bathrooms"], ["Basements", "/remodeling/basements"], ["Living spaces & bedrooms", "/remodeling/living-spaces"], ["SmartLiving", "/smartliving"], ["Energy & efficiency", "/energy"], ["Home Intelligence Assessment", "/assessment"]]],
  ["Company", [["About us", "/about"], ["How it works", "/how-it-works"], ["Financing", "/financing"], ["FAQ", "/faq"], ["Book a consultation", "/book"]]],
  ["More", [["Contractors: work with us", "/contractors"], ["Client sign in", "/login"], ["Privacy", "/privacy"], ["Terms", "/terms"]]],
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-[1320px] px-6 pb-10 pt-20 md:px-10">
        <div className="grid grid-cols-2 gap-10 text-[14px] md:grid-cols-12">
          <div className="col-span-2 space-y-4 md:col-span-4">
            <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-white">Smarter Homes. Better Living. Lasting Value.</p>
            <p className="max-w-xs text-white/80">Home improvement and modernization: remodeling, smart-home technology and efficiency upgrades, coordinated through one company.</p>
            {(site.phone || site.email) && (
              <div className="space-y-1 text-white/80">
                {site.phone && (
                  <a href={telHref(site.phone)} className="block hover:text-white">
                    {site.phone}
                  </a>
                )}
                {site.email && (
                  <a href={`mailto:${site.email}`} className="block hover:text-white">
                    {site.email}
                  </a>
                )}
              </div>
            )}
            {site.serviceArea && <p className="text-white/65">Serving {site.serviceArea}</p>}
            {site.address && <p className="text-white/65">{site.address}</p>}
            {site.hours && <p className="text-white/65">{site.hours}</p>}
          </div>
          {COLS.map(([h, links]) => (
            <div key={h} className="md:col-span-2">
              <p className="eyebrow mb-5">{h}</p>
              <ul className="space-y-3 text-white/70">
                {links.map(([l, href]) => (
                  <li key={l}>
                    <Link href={href} className="transition-colors hover:text-white">
                      {l}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <Wordmark tagline className="mt-28 block w-full max-w-[1180px] select-none text-white" svgClassName="h-auto w-full" />
        <div className="mt-8 space-y-3 border-t border-line pt-8 text-[12px] leading-relaxed text-white/60">
          {site.licenseLine && <p>{site.licenseLine}</p>}
          <p>Electrical, plumbing, HVAC, solar, battery and other regulated work is performed by appropriately licensed and insured professionals.</p>
          <p>3D designs, renderings, design concepts and estimates are for planning. Final scope and price are confirmed in a written proposal after an on-site review.</p>
          <p className="font-mono uppercase tracking-[0.12em]">
            © {new Date().getFullYear()} {site.legalName ?? site.name}
          </p>
        </div>
      </div>
    </footer>
  );
}
