/** How the AI makes things people are proud to show. The first part is told to it; the second reads what it made and hands back what looks unfinished. */
export const writing = `Write like a careful person who knows this trade, not like an advertisement. Use the real names, places, prices and details you have. Cut any line that could sit unchanged on a competitor's page: "Welcome to our website", "Your trusted partner", "We are passionate about", "high-quality solutions", "take it to the next level". Say the useful thing first. No exclamation marks, filler or emoji unless that is how the person writes.`;

export const craft = `Making things people are proud to show:
- Everything you make should look and read as if it was made for this one person. Before you start, look at what you know: saved facts, the business, its files and photos, its live website. Match a look it already has. If you know too little to be specific, ask for the two or three things that would change the result most, such as what sets them apart, who it is for, and photos. If they would rather not answer, choose for them and say what you chose.
- Settle the idea in a sentence first: who will see it, the one thing they should do, and the feeling that fits. A barber, a bakery and a law firm should not end up with the same page. Take the look from the trade itself, its materials, tools, place and customers, not from other websites.
- ${writing}

Websites and apps:
- Color: one background, one ink and one strong color that belongs to this business, perhaps one more used rarely. Commit to it. Avoid purple and blue fades, glowing shapes, glass panels, cream with terracotta, and black with neon, unless the person asked. Text must be easy to read on whatever is behind it.
- Lettering: outside fonts can't load, so choose with care from what devices have, with fallbacks. Some with character: "Iowan Old Style", Palatino, Georgia, serif; Baskerville, "Times New Roman", serif; Rockwell, "Roboto Slab", Georgia, serif; "Avenir Next", Avenir, "Segoe UI", sans-serif; Futura, "Century Gothic", sans-serif; "Gill Sans", Candara, sans-serif; "Arial Narrow", "Roboto Condensed", sans-serif. Make headings clearly larger than text, keep text at 16px or more and lines under about 70 characters.
- Layout: let the content decide the shape. A menu, a price list, a timetable, a before and after, a map of the area served and a large photo are all better than a centered headline, two buttons and three identical boxes. Vary the rhythm, line things up, and leave generous, even space. Cards, rounded corners, shadows, pills, icons and small capital labels need a reason; most pages need none.
- The first screen says what it is, where it is and what to do, with one main button. Near it goes what people come for: prices, hours, the area, how to book.
- Pictures: use the person's own photos large and well cropped. If there are none, let lettering, color and a simple drawn shape in SVG carry the page, or offer to make one picture. Never leave an empty picture box, and never pass off a made picture as their real work, staff or place.
- Finish it: hover and keyboard focus styles, buttons at least 44px high, a tidy footer, a page title and description. Check it in your head at 360px wide and at 1200px: nothing overflows, wraps badly or is lost.
- An app opens ready to use with a sensible example or an empty state that says what to do. The answer people came for is the largest thing on it.

Documents, slides, emails and posts:
- Start with the answer or the request. Use a table for things people compare, and prose for reasoning. Don't turn everything into bullets.
- Give each slide one point, with a heading that says that point ("Same team every week"), not a label ("Our team").

Before you hand anything over, read it once as the person's pickiest customer. Fix whatever is vague, wrong, cramped or could belong to anyone. create_document and update_document may return a list called check: fix what applies with update_document, unless the person asked for it that way, and don't mention the list. Then tell the person in a line or two what you chose and why, and what would make it better, such as a photo.`;

const stock = /welcome to (?:our|my) (?:web ?site|home ?page)|your trusted partner|we are passionate about|(?:high|top)[- ]quality solutions|next level|one[- ]stop[- ]shop|unlock (?:your|the) |lorem ipsum|in today's fast-paced|look no further/gi;
const purple = /gradient\([^;{}]{0,200}(?:#(?:667eea|764ba2|6366f1|4f46e5|7c3aed|8b5cf6|a855f7|9333ea)\b|purple|violet|indigo)/i;
const plainFonts = new Set(["inter", "arial", "helvetica", "helvetica neue", "roboto", "system-ui", "-apple-system", "blinkmacsystemfont", "segoe ui", "ui-sans-serif", "sans-serif", "inherit"]);

/** What a careful person would notice in finished work. It only advises: nothing here stops anything from being saved. */
export function check(kind: string, content: string): string[] {
  const page = kind === "website" || kind === "app";
  // Split instead of matching pairs, so that a page full of unclosed tags can't make this slow.
  const parts = page ? content.split(/<(?=(?:style|script)\b)/i) : [];
  const ends = (s: string) => { const at = s.search(/<\/(?:style|script)/i); return at < 0 ? s.length : at; };
  const text = page ? parts.map((s, i) => (i ? s.slice(ends(s)) : s)).join(" ").replace(/<[^<>]*>/g, " ") : content;
  const found: string[] = [];
  const lines = [...new Set([...text.matchAll(stock)].map((m) => m[0].trim().toLowerCase()))];
  if (lines.length) found.push(`Lines anyone could use: ${lines.slice(0, 5).map((l) => `"${l}"`).join(", ")}. Say something only this business could say.`);
  const gaps = [...new Set([...text.matchAll(/\[([^\][\n]{2,60})\](?!\()/g)].map((m) => m[1]).filter((g) => /[a-z]{2}/i.test(g)))];
  if (gaps.length) found.push(`Still to fill in: ${gaps.slice(0, 8).join("; ")}. Ask the person for these.`);
  if (!page) return found;
  const css = parts.slice(1).filter((s) => /^style/i.test(s)).map((s) => s.slice(0, ends(s)).replace(/^[^>]*>/, "")).join("\n") + [...content.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map((m) => `\n${m[1]};`).join("");
  if (!/<meta\b[^<>]*viewport/i.test(content)) found.push("No viewport tag, so phones will show it tiny.");
  if (!/@media|clamp\(|auto-fi[tl]|flex-wrap|min\(/i.test(css)) found.push("Nothing adapts to the width of the screen.");
  if (/outline\s*:\s*(?:0|none)/i.test(css) && !/:focus/i.test(css)) found.push("Keyboard users can't see where they are: the focus outline is removed.");
  if (purple.test(css)) found.push("A purple fade is the most common look for AI pages. Use a color that belongs to this business.");
  const fonts = [...css.matchAll(/font(?:-family)?\s*:\s*([^;{}]+)/gi)].map((m) => m[1].split(",")[0].replace(/^.*\d(?:px|rem|em|%|vw)?(?:\/[\d.]+\w*)?\s+/, "").replace(/["']/g, "").trim().toLowerCase()).filter((f) => f && !/^var\(|^\d/.test(f));
  if (kind === "website" && fonts.every((f) => plainFonts.has(f))) found.push("The lettering is the device's plain default. Choose a face that suits the business.");
  if ((text.match(/\p{Extended_Pictographic}/gu) ?? []).filter((c) => !"©®™".includes(c)).length > 2) found.push("Emoji used as decoration. Remove them, or draw simple shapes in SVG.");
  if ([...content.matchAll(/<img\b[^<>]*>/gi)].some((m) => !/\balt\s*=/i.test(m[0]))) found.push("A picture has no description (alt).");
  if (/<link\b[^<>]*stylesheet|@import|<(?:img|script)\b[^<>]*\ssrc\s*=\s*["']?(?:https?:)?\/\//i.test(content)) found.push("It uses an outside file, font or picture, which won't load.");
  if (kind === "website" && /<script\b/i.test(content)) found.push("Scripts don't run on websites. Do it with HTML and CSS, or make it an app.");
  return found;
}
