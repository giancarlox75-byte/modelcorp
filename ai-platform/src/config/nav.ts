import { audiences, modules, type Status } from "./platform";

export type NavLink = { label: string; href: string; note?: string; status?: Status };
export type NavItem = { label: string; href: string; children?: NavLink[]; all?: NavLink };

export const resources: NavLink[] = [
  { label: "Documentation", href: "/docs", note: "How ModelCorp works" },
  { label: "Videos", href: "/videos", note: "Watch it work" },
  { label: "Help Center", href: "/help", note: "Common questions, answered" },
  { label: "Updates", href: "/updates", note: "What we're building, in what order" },
  { label: "Home services", href: "/home-services", note: "For plumbers, electricians, cleaners and more" },
  { label: "Website assistant", href: "/website-assistant", note: "Answers visitors and brings you leads" },
  { label: "Amazon FBA", href: "/amazon-fba", note: "Start and run it, with a free calculator" },
  { label: "Blog", href: "/blog", note: "Guides for small businesses" },
];

export const mainNav: NavItem[] = [
  { label: "Platform", href: "/platform", children: modules.map((m) => ({ label: m.name, href: `/platform/${m.slug}`, note: m.line, status: m.status })), all: { label: "See the whole platform", href: "/platform" } },
  { label: "Solutions", href: "/solutions", children: audiences.map((a) => ({ label: a.name, href: `/solutions#${a.slug}`, note: a.line })), all: { label: "All solutions", href: "/solutions" } },
  { label: "AI Agents", href: "/platform/agents" },
  { label: "Pricing", href: "/pricing" },
  { label: "Resources", href: "/docs", children: resources },
];

export const footerNav: { title: string; links: NavLink[] }[] = [
  { title: "Company", links: [{ label: "About ModelCorp", href: "/about" }, { label: "Our vision", href: "/vision" }, { label: "Contact", href: "/contact" }, { label: "Careers", href: "/careers" }] },
  { title: "Platform", links: modules.map((m) => ({ label: m.name, href: `/platform/${m.slug}` })) },
  { title: "Resources", links: resources.map(({ label, href }) => ({ label, href })) },
  { title: "Legal", links: [{ label: "Privacy Policy", href: "/privacy" }, { label: "Terms of Service", href: "/terms" }, { label: "Cookie Policy", href: "/cookies" }, { label: "Security", href: "/security" }] },
];
