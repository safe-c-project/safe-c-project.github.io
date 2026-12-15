// The /docs/exclusivity/ page: safe-c-docs/exclusivity.md with each rule's code shown as a Rust / Safe C++
// pair. The prose comes from the markdown; the code is the full programs in src/exclusivity/, and the
// squiggles and error lines come from src/exclusivity/results.json, written by exclusivity-verify.ts from
// real rustc and Safe C++ runs.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { esc, lineHtml, playLink, type Lang } from "./landing";
import type { Diag, Results } from "./exclusivity-verify";

const DIR = join(import.meta.dir, "src", "exclusivity");
const RUST_PLAY = "https://play.rust-lang.org/?version=stable&mode=debug&edition=2021&code=";

// One sentence under each rule heading. Rule 4's markdown already opens with one.
const LEAD: Record<number, string> = {
  1: "Safe C++ ends a borrow only when the memory it points into may be freed or moved.",
  2: "When a call returns a borrow, the caller tracks it as a borrow of the arguments it came from.",
  3: "A call can't pass the same memory twice when the callee may write through one of the two.",
  5: "A function the library calls has no checked call site, so it has to work when two of its arguments are the same object.",
};
// What the green lines in a Safe C++ pane show: code Rust refuses that Safe C++ accepts.
const OK_NOTE: Record<string, string> = {
  "1": "accepted: writing another element can't move the buffer, so <code>r</code> stays valid.",
  "2": "accepted: no lifetime to write, the body shows the result borrows only from <code>a</code>.",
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

const pair = (a: Pane, b: Pane) => `<div class="pair">${paneHtml(a)}${paneHtml(b)}</div>`;

export function exclusivityHtml(text: string, md: (s: string) => string): string {
  const res: Results = JSON.parse(readFileSync(join(DIR, "results.json"), "utf8"));
  const parts = text.split(/^(?=## )/m);
  const intro = parts.shift()!;
  // Summary table rows by rule number: [rule, same, Safe C++ accepts more, Rust accepts more].
  const rows = new Map<number, string[]>();
  for (const m of intro.matchAll(/^\| (\d)\. (.*)\|\s*$/gm))
    rows.set(+m[1]!, m[2]!.split("|").map((c) => c.trim()));
  let html = md(intro);
  let rest = "";
  for (const part of parts) {
    const title = part.match(/^## (.*)$/m)![1]!;
    const num = title.match(/^(\d)\. /)?.[1];
    if (!num) { rest += part; continue; }
    const n = +num, src = (ext: string) => readFileSync(join(DIR, `${n}.${ext}`), "utf8");
    const r = res[num], row = rows.get(n);
    if (!r?.cpp || !row) throw new Error(`exclusivity.md rule ${n}: no results.json entry or summary row`);
    const body = part.slice(part.indexOf("\n") + 1);
    const t0 = body.indexOf("<table>"), t1 = body.indexOf("</table>");
    if (t0 < 0 || t1 < 0) throw new Error(`exclusivity.md rule ${n}: no <table> with the code pair`);
    let after = body.slice(t1 + "</table>".length);
    const tryLine = /^Try both:.*$/m;
    if (!tryLine.test(after)) throw new Error(`exclusivity.md rule ${n}: no "Try both:" line`);
    after = after.replace(tryLine, "");
    const whyAt = after.search(/^Why that's enough: /m);
    const why = whyAt < 0 ? "" : after.slice(whyAt).trim();
    if (whyAt >= 0) after = after.slice(0, whyAt);

    html += md(`## ${title}`);
    const before = body.slice(0, t0).trim();
    html += before ? md(before) : `<p>${inline(md, LEAD[n] ?? "")}</p>`;
    // Rule 2's accepted lines get their own pair below, next to the Rust that refuses them.
    const okHere = n !== 2 && OK_NOTE[num] ? r.cppOk : [];
    html += pair(
      { lang: "rust", file: `${n}.rs`, code: src("rs"), diag: r.rust },
      { lang: "cpp", file: `${n}.cpp`, code: src("cpp"), diag: r.cpp, ok: okHere, okNote: okHere.length ? OK_NOTE[num] : undefined });
    html += md(after.trim());
    if (n === 2) {
      // pick on its own: Rust refuses it without <'a>, Safe C++ takes it as written.
      const ok = r.cppOk, lines = src("cpp").split("\n").slice(ok[0]! - 1, ok.at(-1));
      html += `<p class="sub">The same <code>pick</code> with no lifetime written:</p>` + pair(
        { lang: "rust", file: "2b.rs", code: readFileSync(join(DIR, "2b.rs"), "utf8"), diag: res["2b"]!.rust },
        { lang: "cpp", file: "2.cpp", code: lines.join("\n"), ok, okNote: OK_NOTE["2"], first: ok[0], caption: `lines ${ok[0]}-${ok.at(-1)} of the program above` });
    }
    const [, same, cxxMore, rustMore] = row;
    const dd = (label: string, v?: string) => v ? `<dt>${label}</dt><dd>${inline(md, v)}</dd>` : "";
    html += `<dl class="sd">${dd("Same in both", same)}${dd("Safe C++ accepts more", cxxMore)}${dd("Rust accepts more", rustMore)}</dl>`;
    if (why) html += md(why).replace(/^<p>Why that's enough: /, `<p class="why"><strong>Why that's enough:</strong> `);
  }
  return `<div class="ex">${html}${md(rest)}</div>`;
}

export const EXCLUSIVITY_CSS = `
main:has(.ex){max-width:1000px}
.ex .pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;margin:18px 0 20px;align-items:start}
.ex .pane{margin:0;background:var(--navy);border-radius:10px;overflow:hidden;min-width:0;display:flex;flex-direction:column}
.ex figcaption{display:flex;justify-content:space-between;gap:10px;padding:8px 14px;font-size:13.5px;font-weight:650;color:#e6edf3;border-bottom:1px solid #1f3d5e}
.ex figcaption .cap{font-weight:400;color:#a9bacb}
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
