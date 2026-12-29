/** Small apps the AI makes. Their scripts run in a sealed frame: no network, no cookies, nothing of ours in reach. All they can do is ask the page around them. */

// First in the page, so nothing before it can load. The page around it has rules of its own, and both count.
const rules = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src http: https: data: blob:; font-src data:; form-action 'none'; base-uri 'none'";
const inside = `<meta http-equiv="Content-Security-Policy" content="${rules}"><script>window.mc=(()=>{let n=0;const w={};addEventListener("message",e=>{if(e.source!==parent||!e.data||!w[e.data.mc])return;const f=w[e.data.mc];delete w[e.data.mc];e.data.error?f[1](new Error(e.data.error)):f[0](e.data.value)});const ask=(what,data)=>new Promise((a,b)=>{w[++n]=[a,b];parent.postMessage({mc:n,what,data},"*")});return{load:()=>ask("load"),save:d=>ask("save",d),send:d=>ask("send",d)}})()</script>`;

/** The app's page with the three things it may ask for: mc.load(), mc.save(data) and mc.send(details). */
export function withBridge(html: string) {
  const at = /<head\b[^>]*>/i.exec(html) ?? /<html\b[^>]*>/i.exec(html) ?? /<!doctype[^>]*>/i.exec(html);
  const cut = at ? at.index + at[0].length : 0;
  return html.slice(0, cut) + inside + html.slice(cut);
}

export const FRAME = "allow-scripts allow-forms";
const attribute = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** An app that is online. What someone saves stays in their own browser, and what they send reaches the owner's customer list. */
export function liveApp({ base, slug, title, html, foot }: { base: string; slug: string; title: string; html: string; foot: string }) {
  const js = `(()=>{const f=document.querySelector("iframe"),k=${JSON.stringify(`mc-app:${slug}`)},go={load:()=>JSON.parse(localStorage.getItem(k)||"null"),save:d=>{const s=JSON.stringify(d??null);if(s.length>300000)throw Error("That's too much to save.");localStorage.setItem(k,s);return true},send:async d=>{const b=new FormData();for(const[x,v]of Object.entries(d||{}).slice(0,16))b.append(x,typeof v==="string"?v:JSON.stringify(v));const r=await fetch(${JSON.stringify(`${base}/lead`)},{method:"POST",body:b});if(!r.ok)throw Error(r.status===400?"Add an email address or a phone number.":"It couldn't be sent. Try again later.");return true}};addEventListener("message",async e=>{if(e.source!==f.contentWindow||!e.data||typeof e.data.mc!=="number"||!Object.hasOwn(go,e.data.what))return;const a={mc:e.data.mc};try{a.value=await go[e.data.what](e.data.data)}catch(x){a.error=String(x.message||x)}f.contentWindow.postMessage(a,"*")});f.srcdoc=document.getElementById("app").content.textContent})()`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${attribute(title)}</title><style>html,body{margin:0;height:100%;background:#fff}body{display:flex;flex-direction:column}iframe{flex:1;border:0;width:100%}</style></head><body><iframe sandbox="${FRAME}" title="${attribute(title)}"></iframe><template id="app">${attribute(withBridge(html))}</template>${foot}<script>${js.replace(/<\//g, "<\\/")}</script></body></html>`;
}

export const appHeaders = (base: string) => ({
  "Content-Type": "text/html; charset=utf-8",
  // The frame inherits these, so an app can't load, send or open anything elsewhere.
  "Content-Security-Policy": `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src ${new URL(base).origin} data: blob:; font-src data:; connect-src ${base}/lead; frame-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'`,
});
