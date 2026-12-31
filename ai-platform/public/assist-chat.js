// The assistant's page. Runs in a frame on a business's website, or by itself.
(function () {
  var main = document.querySelector("main[data-key]");
  if (!main) return;
  var $ = function (id) { return document.getElementById(id); };
  var key = main.dataset.key, talk = $("talk"), ask = $("ask"), text = $("text"), lead = $("lead"), quick = $("quick");
  var store = "mc-assist-" + key, chat, busy = false, said = [];
  var read = function () { try { return JSON.parse(sessionStorage.getItem(store)); } catch (e) { return null; } };
  var keep = function () { try { sessionStorage.setItem(store, JSON.stringify({ chat: chat, said: said })); } catch (e) {} };

  // Words only. The one kind of link is to our own pages, such as a booking.
  function fill(p, words) {
    p.textContent = "";
    words.split(/(https?:\/\/[^\s]*[^\s.,;:!?)])/).forEach(function (w, i) {
      if (i % 2 && w.indexOf(location.origin + "/") === 0) {
        var a = document.createElement("a");
        a.href = w; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Open your booking";
        p.appendChild(a);
      } else p.appendChild(document.createTextNode(w));
    });
  }
  function add(who, words) {
    var p = document.createElement("p");
    p.className = who;
    fill(p, words);
    talk.appendChild(p);
    talk.scrollTop = talk.scrollHeight;
    return p;
  }
  /** When the AI can't answer, nobody is lost: they can still leave a message. */
  function leave(why, words) {
    $("why").textContent = why;
    if (words) lead.elements.wants.value = words;
    ask.hidden = quick.hidden = true;
    lead.hidden = false;
    if (words) lead.elements.name.focus();
  }
  var why = { hours: "Leave your details and we'll get back to you.", chat: "This chat has got long. Leave your details and the business will take it from here.", address: "Leave your details and the business will get back to you." };

  async function send(words) {
    words = words.trim();
    if (!words || busy) return;
    busy = true;
    quick.hidden = true;
    text.value = "";
    size();
    var mine = add("me", words), wait = add("them wait", "Writing");
    try {
      var r = await fetch("/api/assist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: key, chat: chat, text: words }) });
      if (!r.ok) {
        var no = await r.json().catch(function () { return {}; });
        wait.remove();
        leave(why[no.reason] || "I can't answer right now. Leave your details and the business will get back to you.", words);
        return;
      }
      chat = r.headers.get("X-Chat");
      var reader = r.body.pipeThrough(new TextDecoderStream()).getReader(), all = "";
      for (var x = await reader.read(); !x.done; x = await reader.read()) {
        all += x.value;
        wait.className = "them";
        fill(wait, all);
        talk.scrollTop = talk.scrollHeight;
      }
      said.push(["me", words], ["them", all]);
      keep();
    } catch (e) {
      wait.remove();
      mine.remove();
      text.value = words;
      add("them", "The connection dropped. Please send that again.");
    } finally {
      busy = false;
      if (!ask.hidden && matchMedia("(pointer: fine)").matches) text.focus();
    }
  }
  function size() { text.style.height = "auto"; text.style.height = Math.min(text.scrollHeight, 120) + "px"; }

  ask.addEventListener("submit", function (e) { e.preventDefault(); send(text.value); });
  text.addEventListener("input", size);
  text.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(text.value); }
  });
  quick.addEventListener("click", function (e) { if (e.target.tagName === "BUTTON") send(e.target.textContent); });
  lead.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (busy) return;
    busy = true;
    $("wrong").textContent = "";
    var f = lead.elements;
    try {
      var r = await fetch("/api/assist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: key, lead: { name: f.name.value, email: f.email.value.trim(), phone: f.phone.value, wants: f.wants.value } }) });
      var d = await r.json().catch(function () { return {}; });
      if (r.ok) { lead.hidden = true; add("them", "Thank you. Your message was sent, and the business will get back to you."); }
      else $("wrong").textContent = d.error || "That didn't work. Try again.";
    } catch (x) { $("wrong").textContent = "The connection dropped. Try again."; }
    busy = false;
  });

  if (window.parent !== window) {
    var close = function () { parent.postMessage("modelcorp-close", "*"); };
    $("close").hidden = false;
    $("close").addEventListener("click", close);
    addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  }
  var before = read();
  if (before && before.said && before.said.length) {
    chat = before.chat;
    said = before.said;
    said.forEach(function (s) { add(s[0], s[1]); });
    quick.hidden = true;
  }
  if ("rest" in main.dataset) leave(why.hours);
})();
