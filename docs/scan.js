"use strict";
const rules = {
  "sponsor": "\\b(?:sponsored by|brought to you by|thanks to (?:our|the) sponsors?|our sponsor(?:s)?)\\b|\\bsponsors?\\s*:|\\bsponsored (?:post|content)\\b|#sponsored\\b",
  "partnership": "\\b(?:paid partnership|in partnership) with\\b",
  "affiliate": "\\baffiliate (?:links?|disclosure|commission)\\b|\\b(?:earn|receive) (?:a )?(?:small )?commission\\b",
  "ad": "(?<!\\w)#ad\\b|\\bpaid (?:advertisement|promotion)\\b"
};
const el = id => document.getElementById(id);
const columns = ["feed","date","title","source","signal","phrase","excerpt"];
let matches = [], shown = 0, generation = 0;
const tag = n => n.localName.toLowerCase();
function plain(n) {
  const raw = n.textContent;
  const fragment = document.createElement("template");
  fragment.innerHTML = raw.replace(/<[^>]{1,1000}>/g, token =>
    /^<\/?(script|style)\b/i.test(token) ? token : " ");
  fragment.content.querySelectorAll("script,style").forEach(node => node.remove());
  return fragment.content.textContent.replace(/\s+/g," ").trim();
}
function scan(text, filename) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error("Choose a feed without a DTD or entity declarations.");
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.querySelector("parsererror") || !["feed","rss"].includes(tag(doc.documentElement)))
    throw Error("Choose a valid RSS or Atom file.");
  const rows = [];
  let count = 0;
  for (const item of doc.getElementsByTagName("*")) {
    if (!["entry","item"].includes(tag(item))) continue;
    count++;
    const fields = Object.create(null);
    let url = "";
    for (const node of item.children) {
      const key = tag(node);
      if (key === "link" && !url && (!node.hasAttribute("rel") || node.getAttribute("rel")==="alternate")) {
        const value = (node.getAttribute("href") || node.textContent).trim();
        try { if (/^https?:$/.test(new URL(value).protocol)) url = value; } catch {}
      }
      if (["published","pubdate","updated","title","encoded","content","description","summary"].includes(key))
        fields[key] = plain(node);
    }
    const date = fields.published || fields.pubdate || fields.updated || "";
    const title = fields.title || "";
    for (const field of new Set([title,fields.encoded,fields.content,fields.description,fields.summary])) {
      if (!field) continue;
      for (const [signal,rule] of Object.entries(rules)) {
        for (const m of field.matchAll(new RegExp(rule,"gi"))) {
          if (rows.length >= 5000) throw Error("More than 5,000 matches. Split the feed or use the Python scanner.");
          rows.push([filename,date,title,url,signal,m[0],field.slice(Math.max(0,m.index-65),m.index+m[0].length+115)]);
        }
      }
    }
  }
  return {rows,count};
}
function render() {
  for (const row of matches.slice(shown,shown+20)) {
    const card = document.createElement("article");
    for (const [name,text] of [["small",row[4]+" · "+row[5]],["h2",row[2]||"Untitled"],["blockquote",row[6]]]) {
      const node = document.createElement(name);
      node.textContent = text;
      card.append(node);
    }
    el("cards").append(card);
    shown++;
  }
  el("more").hidden = shown >= matches.length;
}
async function load(file) {
  const ticket = ++generation;
  matches = []; shown = 0;
  el("cards").replaceChildren();
  el("save").disabled = true;
  el("more").hidden = true;
  el("name").textContent = el("error").textContent = "";
  el("stats").textContent = "Reading feed…";
  try {
    if (file.size > 10000000) throw Error("Choose a file up to 10 MB.");
    const bytes = await file.arrayBuffer();
    if (ticket !== generation) return;
    const result = scan(new TextDecoder("utf-8",{fatal:true}).decode(bytes),file.name);
    matches = result.rows;
    el("name").textContent = file.name;
    el("stats").textContent = matches.length+" "+(matches.length===1?"match":"matches")+" in "+result.count+" "+(result.count===1?"item":"items");
    el("save").disabled = !matches.length;
    render();
  } catch (err) {
    if (ticket !== generation) return;
    el("stats").textContent = "No results loaded";
    el("error").textContent = err instanceof TypeError ? "Choose a UTF-8 file." : err.message;
  }
}
el("more").onclick = render;
el("file").onchange = e => {
  const file = e.target.files[0];
  e.target.value = "";
  if (file) load(file);
};
el("example").onclick = () => load(new File([`<rss version="2.0"><channel>
<item><title>Planning a product launch</title><description>Sponsored by Example Labs. See the launch checklist.</description></item>
<item><title>How we chose a CRM</title><description>This post contains affiliate links.</description></item>
<item><title>Editor’s note</title><description>This issue was not sponsored by any vendor.</description></item>
</channel></rss>`],"example.xml"));
el("save").onclick = () => {
  const cell = s => '"'+(/^\s*[=+@-]/.test(s)?"'":"")+s.replaceAll('"','""')+'"';
  const text = [columns,...matches].map(r=>r.map(cell).join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF",text],{type:"text/csv"}));
  a.download = "review.csv";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};