// The /docs/exclusivity/ page: safe-c-docs/exclusivity.md with each rule's code shown as a Safe C++ pane and
// its Rust equivalent folded under it, plus single Safe C++ panes for each rule's "In C++" examples. The prose comes from the markdown; the code is the full programs in src/exclusivity/, and the
// squiggles and error lines come from src/exclusivity/results.json, written by exclusivity-verify.ts from
// real rustc and Safe C++ runs.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { esc, lineHtml, playLink, type Lang } from "./landing";
import { RUST_PLAY, type Diag, type Results } from "./exclusivity-verify";

const DIR = join(import.meta.dir, "src", "exclusivity");

// One sentence under a rule heading that has no prose before its first example.
const LEAD: Record<number, string> = {
  1: "A function can reach memory only through its arguments and through globals whose memory is never freed or moved.",
  2: "A call, constructor, container or lambda that receives two borrows can't get overlapping ones when it may write through one of them.",
  3: "Safe C++ ends a borrow only when the memory it points into may be freed or moved.",
  4: "When a call returns a borrow, the caller tracks it as a borrow of the arguments it came from, and a struct holding views is tracked the same way.",
};
// What the green lines in a Safe C++ pane show: code Rust refuses that Safe C++ accepts.
const OK_NOTE: Record<string, string> = {
  "3": "accepted: writing another element can't move the buffer, so <code>r</code> stays valid.",
  "4": "accepted: no lifetime to write, the body shows the result borrows only from <code>s</code>.",
  "4c": "accepted: <code>v</code> borrows from the caller's <code>name</code>.",
  "4d": "accepted: <code>kept</code> outlives <code>names</code>.",
};

const inline = (md: (s: string) => string, s: string) => md(s).trim().replace(/^<p>|<\/p>$/g, "");

function codeHtml(code: string, lang: Lang, mark?: [number, number, number], ok: number[] = [], first = 1): string {
  const lines = code.replace(/\n$/, "").split("\n");
  return lines.map((l, i) => {
    const n = first + i;
    const html = mark && mark[0] === n ? lineHtml(l, mark[1] - 1, mark[1] - 1 + mark[2], lang) : lineHtml(l, -1, -1, lang);
    // A wrapped line continues 2ch past its own indent (--i), not at the gutter.
    const indent = l.match(/^ */)![0].length;
    return `<span class="l${ok.includes(n) ? " ok" : ""}"${indent ? ` style="--i:${indent}ch"` : ""}>${html}</span>`;
  }).join("");
}

function errHtml(d: Diag): string {
  const [, code, msg] = d.error.match(/^(error(?:\[\w+\])?): (.*)$/)!;
  const notes = d.notes.map(([line, t]) => `<li><span class="at">line ${line}</span> ${esc(t)}</li>`).join("");
  return `<div class="err"><p><b>${code}</b>: ${esc(msg!)} <span class="at">line ${d.mark[0]}, column ${d.mark[1]}</span></p>${notes ? `<ul>${notes}</ul>` : ""}</div>`;
}

type Pane = { lang: Lang; file: string; code: string; diag?: Diag; ok?: number[]; okNote?: string; first?: number; caption?: string };
function paneHtml(p: Pane): string {
  const full = readFileSync(join(DIR, p.file), "utf8");
  const href = p.lang === "rust" ? RUST_PLAY + encodeURIComponent(full) : playLink("cpp", full);
  const name = p.lang === "rust" ? "Rust" : "Safe C++";
  const status = p.diag ? `<span class="stat no">refused</span>` : `<span class="stat yes">accepted</span>`;
  return `<figure class="pane"><figcaption><span>${name}${p.caption ? ` <span class="cap">${p.caption}</span>` : ""}</span>${status}</figcaption>
<pre style="counter-reset:ln ${(p.first ?? 1) - 1}"><code>${codeHtml(p.code, p.lang, p.diag?.mark, p.ok, p.first)}</code></pre>
${p.diag ? errHtml(p.diag) : ""}${p.okNote ? `<p class="okn">Line${p.ok!.length > 1 ? `s ${p.ok![0]}-${p.ok!.at(-1)}` : ` ${p.ok![0]}`} ${p.okNote}</p>` : ""}
<a class="try" href="${esc(href)}">${p.lang === "rust" ? "Open in the Rust Playground" : "Open in the Safe C++ playground"}</a></figure>`;
}

// The Safe C++ pane at full width, the Rust one closed under it: the page leads with C++.
const pair = (rust: Pane, cpp: Pane) =>
  `<div class="one">${paneHtml(cpp)}</div><details class="rs"><summary>Rust equivalent</summary>${paneHtml(rust)}</details>`;

export function exclusivityHtml(text: string, md: (s: string) => string): string {
  const res: Results = JSON.parse(readFileSync(join(DIR, "results.json"), "utf8"));
  const read = (f: string) => readFileSync(join(DIR, f), "utf8");
  // A part starts at each ##, ### or #### heading; rules are numbered headings at any of those levels, and a deeper
  // heading stays inside its rule.
  const parts = text.split(/^(?=#{2,4} )/m);
  const intro = parts.shift()!;
  // Summary table rows by rule number: [rule, same, Safe C++ accepts more, Rust accepts more].
  const rows = new Map<number, string[]>();
  for (const m of text.matchAll(/^\| (\d)\. (.*)\|\s*$/gm))
    rows.set(+m[1]!, m[2]!.split("|").map((c) => c.trim()));
  const used = new Set<string>();
  const entry = (k: string, n: number) => {
    const r = res[k];
    if (!r) throw new Error(`exclusivity.md rule ${n}: example ${k} has no results.json entry`);
    used.add(k);
    return r;
  };

  // A marked pair: the md's short excerpts is replaced by the full programs src/exclusivity/<k>.{rs,cpp}.
  const examplePair = (k: string, label: string, why: string, n: number) => {
    const r = entry(k, n);
    if (!r.rust || !r.cpp) throw new Error(`exclusivity.md rule ${n}: example ${k} needs both a Rust and a C++ result`);
    // Rule 4's accepted lines get their own pair (4b), next to the Rust that refuses them.
    const okHere = k !== "4" && OK_NOTE[k] ? r.cppOk : [];
    return `<p>${inline(md, why)}</p>` + pair(
      { lang: "rust", file: `${k}.rs`, code: read(`${k}.rs`), diag: r.rust },
      { lang: "cpp", file: `${k}.cpp`, code: read(`${k}.cpp`), diag: r.cpp, caption: inline(md, label), ok: okHere, okNote: okHere.length ? OK_NOTE[k] : undefined });
  };
  // A marker with no table: before with no lifetime. Rust refuses it without <'a>, Safe C++ takes it as written.
  const noTable: Record<string, (n: number) => string> = {
    "4b": (n) => {
      const ok = entry("4", n).cppOk, lines = read("4.cpp").split("\n").slice(ok[0]! - 1, ok.at(-1));
      return `<p class="sub">The same <code>before</code> with no lifetime written:</p>` + pair(
        { lang: "rust", file: "4b.rs", code: read("4b.rs"), diag: entry("4b", n).rust },
        { lang: "cpp", file: "4.cpp", code: lines.join("\n"), ok, okNote: OK_NOTE["4"], first: ok[0], caption: `lines ${ok[0]}-${ok.at(-1)} of the program above` });
    },
  };
  // accepted: a cpp-ok example, which the verifier compiled with no diagnostics at all.
  const cppExample = (k: string, label: string, why: string, n: number, accepted = false) => {
    const r = entry(k, n);
    if (accepted ? r.cpp || r.cppOk.length : !r.cpp)
      throw new Error(`exclusivity.md rule ${n}: C++ example ${k} ${accepted ? "is marked cpp-ok but has a C++ error" : "has no C++ result"}`);
    if (r.cppOk.length && !OK_NOTE[k]) throw new Error(`exclusivity.ts: C++ example ${k} has accepted lines but no OK_NOTE`);
    return `<div class="cx"><p>${inline(md, why)}</p>${paneHtml({ lang: "cpp", file: `${k}.cpp`, code: read(`${k}.cpp`), diag: r.cpp, caption: inline(md, label), ok: r.cppOk, okNote: r.cppOk.length ? OK_NOTE[k] : undefined })}</div>`;
  };

  // Every code example in a rule section is chosen by a marker comment, never by position:
  //   <!-- example: K --> before "**Label.** sentence", a cpp block, a text block, its link and a "Rust equivalent" <details> (or alone, for a
  //     noTable key): a Safe C++ pane with the Rust one folded under it
  //   <!-- cpp-example: K --> before "**Label.** sentence", a cpp block, a text block and a link: one Safe C++ pane
  //   <!-- cpp-ok: K --> before "**Accepted: label.** sentence", a cpp block and a link: one accepted pane
  // Adjacent C++ examples share a two-column grid. The links themselves are checked by exclusivity-verify.ts.
  const LINK = (name: string) => `\\[Open in the ${name}\\]\\([^)\\s]*\\)\\n`;
  const CODE = (lang: string) => `\`\`\`${lang}\\n[\\s\\S]*?\\n\`\`\`\\n`;
  const TOKEN = new RegExp([
    `<!-- example: ([\\w-]+) -->\\n\\*\\*(.+?)\\.\\*\\* ([^\\n]+)\\n\\n${CODE("cpp")}\\n${CODE("text")}\\n${LINK("Safe C\\+\\+ playground")}\\n<details><summary>Rust equivalent</summary>\\n\\n${CODE("rust")}\\n${LINK("Rust Playground")}\\n</details>\\n`,
    /<!-- example: ([\w-]+) -->\n(?!```)/.source,
    `<!-- cpp-example: ([\\w-]+) -->\\n\\*\\*(.+?)\\.\\*\\* ([^\\n]+)\\n\\n${CODE("cpp")}\\n${CODE("text")}\\n${LINK("Safe C\\+\\+ playground")}`,
    `<!-- cpp-ok: ([\\w-]+) -->\\n\\*\\*Accepted: (.+?)\\.\\*\\* ([^\\n]+)\\n\\n${CODE("cpp")}\\n${LINK("Safe C\\+\\+ playground")}`,
  ].join("|"), "g");

  let html = md(intro);
  for (const part of parts) {
    const [, hashes, title] = part.match(/^(#{2,4}) (.*)$/m)! as unknown as [string, string, string];
    const num = title.match(/^(\d)\. /)?.[1];
    // Sections that aren't rules render where they are in the markdown.
    if (!num) { html += md(part); continue; }
    const n = +num, row = rows.get(n);
    if (!row) throw new Error(`exclusivity.md rule ${n}: no summary row`);
    const body = part.slice(part.indexOf("\n") + 1);

    // Chunks of markdown and rendered examples, in order.
    const out: ({ md: string } | { cx: string } | { html: string })[] = [];
    let at = 0;
    for (const m of body.matchAll(TOKEN)) {
      out.push({ md: body.slice(at, m.index) });
      at = m.index! + m[0].length;
      if (m[1]) out.push({ html: examplePair(m[1], m[2]!, m[3]!, n) });
      else if (m[4]) {
        if (!noTable[m[4]]) throw new Error(`exclusivity.md rule ${n}: example ${m[4]} has no <table> after its marker`);
        out.push({ html: noTable[m[4]]!(n) });
      } else if (m[5]) out.push({ cx: cppExample(m[5], m[6]!, m[7]!, n) });
      else out.push({ cx: cppExample(m[8]!, m[9]!, m[10]!, n, true) });
    }
    out.push({ md: body.slice(at) });
    // Whatever is left is prose: a marker, C++ block, Rust pair or link left in it is an example the
    // renderer didn't match, so the build stops rather than show it as plain markdown.
    for (const c of out) {
      if (!("md" in c)) continue;
      const bad = c.md.match(/<!-- (?:example|cpp-example|cpp-ok):.*?-->|```cpp|<table>|<summary>Rust equivalent|\[Open in the [^\]]*\]/);
      if (bad) throw new Error(`exclusivity.md rule ${n}: an example the renderer can't match, at "${bad[0]}"`);
    }

    let sec = md(`${hashes} ${title}`);
    const firstMd = out[0] as { md: string };
    if (!firstMd.md.trim()) sec += `<p>${inline(md, LEAD[n] ?? "")}</p>`;
    let mdBuf = "", grid: string[] = [];
    const flush = () => {
      if (mdBuf.trim()) sec += md(mdBuf.trim());
      mdBuf = "";
    };
    const flushGrid = () => {
      if (grid.length) sec += `<div class="pair cxs">${grid.join("")}</div>`;
      grid = [];
    };
    for (const c of out) {
      if ("md" in c) { if (c.md.trim()) flushGrid(); mdBuf += c.md; continue; }
      flush();
      if ("cx" in c) grid.push(c.cx);
      else { flushGrid(); sec += c.html; }
    }
    flushGrid();
    flush();
    sec = sec.replace(/<p>Why that's enough: /g, `<p class="why"><strong>Why that's enough:</strong> `);
    const [, same, cxxMore, rustMore] = row;
    const dd = (label: string, v?: string) => v ? `<dt>${label}</dt><dd>${inline(md, v)}</dd>` : "";
    const dl = `<dl class="sd">${dd("Same in both", same)}${dd("Safe C++ accepts more", cxxMore)}${dd("Rust accepts more", rustMore)}</dl>`;
    // The summary row goes just before the rule's "Why that's enough", or at the end of the section.
    const whyAt = sec.indexOf(`<p class="why">`);
    html += whyAt < 0 ? sec + dl : sec.slice(0, whyAt) + dl + sec.slice(whyAt);
  }
  const unused = Object.keys(res).filter((k) => !used.has(k));
  if (unused.length) throw new Error(`exclusivity.md: results.json examples with no marker: ${unused.join(", ")}`);
  return `<div class="ex">${html}</div>`;
}

export const EXCLUSIVITY_CSS = `
main:has(.ex){max-width:1000px}
.ex .one{margin:18px 0 10px}
.ex details.rs{margin:0 0 20px}
.ex details.rs>summary{cursor:pointer;display:inline-block;padding:4px 0;font-size:14.5px;font-weight:600;color:var(--navy);list-style:none}
.ex details.rs>summary::-webkit-details-marker{display:none}
.ex details.rs>summary::before{content:"\\25B8";display:inline-block;width:1.2em;transition:transform .15s}
.ex details.rs[open]>summary::before{transform:rotate(90deg)}
.ex details.rs[open]>summary{margin-bottom:8px}
.ex details:not(.rs){margin:0 0 16px}
.ex details:not(.rs)>summary{cursor:pointer;font-weight:600;color:var(--navy)}
.ex .pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;margin:18px 0 20px;align-items:start}
.ex .pane{margin:0;background:var(--navy);border-radius:10px;overflow:hidden;min-width:0;display:flex;flex-direction:column}
.ex figcaption{display:flex;justify-content:space-between;gap:10px;padding:8px 14px;font-size:13.5px;font-weight:650;color:#e6edf3;border-bottom:1px solid #1f3d5e}
.ex figcaption .cap{font-weight:400;color:#a9bacb}
.ex figcaption code{background:#13263b;color:#e6edf3}
.ex .stat{font-weight:600}.ex .stat.no{color:#ff9b9b}.ex .stat.yes{color:#8fe3a8}
.ex .pane pre{margin:0;border-radius:0;padding:10px 0;white-space:pre-wrap;font-size:12.5px;line-height:1.7}
.ex .pane pre code{font-size:12.5px;line-height:1.7}
.ex .pane pre .l{display:block;position:relative;padding:0 12px 0 calc(6ch + var(--i,0ch));text-indent:calc(-2ch - var(--i,0ch))}
.ex .pane pre .l::before{counter-increment:ln;content:counter(ln);position:absolute;left:0;width:3ch;text-align:right;text-indent:0;color:#6f86a0;user-select:none}
.ex .pane pre .l.ok{background:rgba(70,190,110,.18)}
.ex .pane pre i{font-style:normal}.ex .kw{color:#c4a7ff}.ex .ty{color:#7cc4ff}.ex .st{color:#a5d6a7}.ex .nu{color:#f5b87a}.ex .cm{color:#8b9cb2}.ex .pp{color:#c4a7ff}
.ex u.bad{text-decoration:underline wavy #ff6b6b;text-decoration-skip-ink:none;text-underline-offset:2px;text-decoration-thickness:1.5px}
.ex .err{background:#071a2d;padding:10px 14px;border-top:1px solid #1f3d5e;font:12.5px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;color:#ffc2c2}
.ex .err p{margin:0}.ex .err b{color:#ff8a8a}
.ex .err ul{margin:6px 0 0;padding:0;list-style:none;color:#c9d6e4}
.ex .err .at{color:#8fa6bd;white-space:nowrap}
.ex .okn{margin:0;background:#071a2d;padding:8px 14px;border-top:1px solid #1f3d5e;font-size:13.5px;color:#a8ecbb}
.ex .okn code{background:#13263b;color:#e6edf3}
.ex .try{display:block;margin-top:auto;padding:9px 14px;border-top:1px solid #1f3d5e;font-size:14px;font-weight:600;color:#ffb35c;text-decoration:none}
.ex .try:hover{color:#fff;background:#12355c}
.ex .sub{margin:18px 0 -6px}
.ex .cxs .cx{min-width:0;display:flex;flex-direction:column}.ex .cxs .cx>p{margin:0 0 10px;font-size:15px}
.ex dl.sd{background:var(--code);border-radius:10px;padding:12px 16px;margin:18px 0;display:grid;grid-template-columns:max-content minmax(0,1fr);gap:6px 16px;font-size:15px}
.ex dl.sd dt{font-weight:650;color:var(--navy)}.ex dl.sd dd{margin:0}
.ex .why strong{color:var(--navy)}
@media (max-width:860px){
  .ex .pair{grid-template-columns:minmax(0,1fr)}
  .ex .pane pre{white-space:pre;overflow-x:auto}
  .ex .pane pre .l{display:block;width:max-content;min-width:100%;text-indent:0;padding-left:5ch}
  .ex dl.sd{grid-template-columns:minmax(0,1fr);gap:2px}
  .ex dl.sd dd{margin-bottom:8px}
}
`;
