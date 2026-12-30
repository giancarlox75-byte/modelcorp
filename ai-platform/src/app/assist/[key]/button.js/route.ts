import { inkOn } from "@/config/assistant";
import { assistLink, findAssistant } from "@/lib/platform/assistant";

/** The chat button for a business's own website. Everything else stays in a frame, so neither side can read the other. */
export async function GET(_: Request, { params }: { params: Promise<{ key: string }> }) {
  const f = await findAssistant((await params).key);
  const code = f?.on ? `(${button})(${JSON.stringify({ link: assistLink(f.assistant.key), color: f.assistant.color, ink: inkOn(f.assistant.color) })});` : "/* The assistant is switched off. */";
  return new Response(code, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "public, max-age=300", "Cross-Origin-Resource-Policy": "cross-origin" } });
}

const button = `function (o) {
  if (window.__modelcorpAssistant) return;
  window.__modelcorpAssistant = true;
  function start() {
    var host = document.createElement("div");
    var root = host.attachShadow({ mode: "open" });
    root.innerHTML = "<style>:host{all:initial}button{position:fixed;right:20px;bottom:20px;z-index:2147483000;min-height:52px;padding:0 22px;border:0;border-radius:26px;font:600 16px/1 system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 18px rgba(0,0,0,.25)}button:focus-visible{outline:3px solid #000;outline-offset:3px;box-shadow:0 0 0 3px #fff}iframe{position:fixed;right:20px;bottom:84px;z-index:2147483000;width:384px;height:min(620px,calc(100vh - 110px));border:0;border-radius:20px;background:#fff;box-shadow:0 10px 44px rgba(0,0,0,.3)}[hidden]{display:none!important}@media(max-width:520px){iframe{inset:0;width:100%;height:100%;border-radius:0}}</style>";
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = "Ask us";
    b.setAttribute("aria-expanded", "false");
    b.style.background = o.color;
    b.style.color = o.ink;
    var frame;
    function show(on) {
      if (on && !frame) {
        frame = document.createElement("iframe");
        frame.title = "Chat";
        frame.src = o.link;
        root.appendChild(frame);
      }
      if (frame) frame.hidden = !on;
      b.textContent = on ? "Close" : "Ask us";
      b.setAttribute("aria-expanded", String(on));
      if (on) frame.focus(); else b.focus();
    }
    b.addEventListener("click", function () { show(!frame || frame.hidden); });
    addEventListener("message", function (e) { if (frame && e.source === frame.contentWindow && e.data === "modelcorp-close") show(false); });
    root.appendChild(b);
    document.body.appendChild(host);
  }
  if (document.body) start(); else addEventListener("DOMContentLoaded", start);
}`;
