// The landing page at /docs/: a dark product page (hero, the example viewer, a grid of what it does,
// proof, quotes). The guide and reference pages keep the docs layout in docs.ts.
// The numbers in the proof card come from the Evidence section of safe-c-docs/guide.md: update both together.

import { deflateRawSync } from "node:zlib";
import { C_EXAMPLES, CXX_EXAMPLES, SHORT_EXAMPLES, type Example } from "./examples";

const REPO = "https://github.com/safe-c-project/safe-c";
const GH_ICON = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>`;

const CSS = `
:root{--navy:#0b2540;--lock:#f7931e;--bg:#0b0f15;--panel:#121821;--card:#17202d;--line:#243145;--text:#eef2f7;--dim:#9aa7b8;--blue:#4f9be0}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased}
a{color:inherit}
.glow{position:absolute;inset:0 0 auto 0;height:1100px;pointer-events:none;
  background:radial-gradient(700px 420px at 50% 22%,rgba(0,89,156,.45),transparent 70%),radial-gradient(520px 320px at 78% 62%,rgba(247,147,30,.16),transparent 70%),radial-gradient(520px 320px at 18% 68%,rgba(101,154,210,.14),transparent 70%)}
nav.top{position:relative;z-index:2;max-width:1200px;margin:0 auto;padding:16px 24px;display:flex;align-items:center;gap:28px}
nav.top .brand{display:flex;gap:6px;align-items:center;text-decoration:none;font-weight:700}
nav.top .brand img{width:28px;height:28px}
nav.top .links{display:flex;gap:24px;margin:0 auto;font-size:15px}
nav.top .links a{text-decoration:none;color:var(--dim)}
nav.top .links a:hover{color:#fff}
nav.top .right{display:flex;align-items:center;gap:14px}
nav.top .gh{display:flex;color:var(--dim)}
nav.top .gh:hover{color:#fff}
nav.top .gh svg{width:22px;height:22px;fill:currentColor}
.menu{display:none}
.menu summary{list-style:none;cursor:pointer;font-weight:600;font-size:15px}
.menu summary::-webkit-details-marker{display:none}
.menu>div{position:absolute;left:16px;right:16px;top:64px;z-index:5;max-height:75vh;overflow:auto;background:var(--card);border-radius:18px;padding:18px 22px 22px;box-shadow:0 18px 50px rgba(0,0,0,.6)}
.menu h4{margin:16px 0 4px;font-size:13px;font-weight:600;color:var(--dim)}
.menu a{display:block;padding:8px 0;color:var(--text);text-decoration:none}
.pill{display:inline-block;border-radius:999px;padding:11px 24px;font-weight:600;font-size:15.5px;text-decoration:none;white-space:nowrap}
.pill.light{background:#e9eef4;color:#0b0f15}
.pill.light:hover{background:#fff}
.pill.dark{background:#252e3b;color:#fff}
.pill.dark:hover{background:#2f3a4a}
.pill.sm{padding:8px 16px;font-size:14px}
header.hero{position:relative;z-index:1;text-align:center;padding:56px 24px 28px;max-width:980px;margin:0 auto}
.hero .logos img{width:86px;height:86px;margin:0 8px;filter:drop-shadow(0 10px 30px rgba(0,89,156,.5))}
.hero h1{font-size:62px;line-height:1.08;letter-spacing:-.025em;font-weight:300;margin:26px 0 18px}
.hero h1 b{font-weight:750}
.hero p.sub{font-size:20px;color:var(--dim);max-width:640px;margin:0 auto 30px}
.hero .ctas{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
.hero .meta{margin-top:18px;font-size:14px;color:var(--dim)}
.demo{position:relative;z-index:1;max-width:900px;margin:22px auto 0;padding:0 24px}
.demo .ex{box-shadow:0 30px 90px rgba(0,0,0,.55),0 0 0 1px var(--line)}
main.panel{position:relative;z-index:1;margin-top:44px;background:var(--panel);border-radius:44px 44px 0 0;padding:90px 24px 40px}
.wrap{max-width:1140px;margin:0 auto}
.intro{display:grid;grid-template-columns:1fr 1fr;gap:40px;align-items:end;margin-bottom:40px}
.intro h2{font-size:46px;line-height:1.1;letter-spacing:-.02em;margin:0;font-weight:700}
.intro p{color:var(--dim);font-size:18px;margin:0}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
.card{background:var(--card);border-radius:24px;padding:28px;display:flex;flex-direction:column;gap:12px;min-height:260px;min-width:0;box-shadow:0 0 0 1px var(--line) inset}
.card h3{margin:0;font-size:21px;letter-spacing:-.01em}
.card p{margin:0;color:var(--dim);font-size:15.5px}
.card .go{margin-top:auto;font-weight:600;text-decoration:none;font-size:15px}
.card .go:hover{color:var(--lock)}
.card pre{margin:4px 0 0;background:#0d141e;border-radius:12px;padding:12px 14px;font:13px/1.55 ui-monospace,Menlo,monospace;overflow-x:auto;color:#d7dee8;white-space:pre-wrap;overflow-wrap:anywhere}
.card .del{color:#ff9b9b}.card .add{color:#8ee49a}.card .err{color:#ff9b9b}.card .dim{color:#7d8a9c}
.card.wide{grid-column:span 2}.full{grid-column:1/-1}.tall{grid-row:span 2}
.pipe{display:block;width:100%;height:auto;margin:6px 0 18px}
.pipe.v{display:none;max-width:420px;margin:6px auto 18px}
@media (max-width:600px){.pipe.h{display:none}.pipe.v{display:block}}
.pipe text{text-anchor:middle;font:600 15px system-ui,-apple-system,sans-serif;fill:#e8edf4}
.pipe text.m{font-weight:400;font-size:13px;fill:#9aa7b8}
.pipe text.mono{font-family:ui-monospace,Menlo,monospace}
.pipe .ln{fill:none;stroke:#5b6b82;stroke-width:2}
.pipe.h .ln{marker-end:url(#ah)}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:6px}
.stats a{display:block;background:#0d141e;border-radius:14px;padding:14px 10px;text-align:center;text-decoration:none}.stats a:hover{background:#132030}
.stats b{display:block;font-size:28px;color:var(--lock);letter-spacing:-.01em}
.stats span{font-size:13px;color:var(--dim)}
section.quotes,section.users{margin-top:90px}
section.users h2{font-size:38px;line-height:1.15;letter-spacing:-.02em;margin:0 0 26px}
.us{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
.us a{background:var(--card);border-radius:24px;padding:22px 26px;box-shadow:0 0 0 1px var(--line) inset;display:flex;flex-direction:column;gap:6px;color:var(--text);text-decoration:none}
.us b{font-size:20px}
.us span{color:var(--dim);font-size:15px}
.users h3{font-size:17px;font-weight:600;color:var(--dim);margin:26px 0 12px}
.users .all{margin:20px 0 0}
section.quotes h2,section.end h2{font-size:38px;letter-spacing:-.02em;margin:0 0 26px}
.qs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
.q{background:var(--card);border-radius:24px;padding:26px;box-shadow:0 0 0 1px var(--line) inset;display:flex;flex-direction:column;gap:16px}
.q p{margin:0;font-size:17px;line-height:1.5}
.q .who{margin-top:auto;color:var(--dim);font-size:14.5px}
.q .who a{color:var(--text)}
section.end{margin:100px auto 0;text-align:center;max-width:720px}
section.next{margin:90px 0 0}
.bs{margin:0 auto 70px;max-width:760px;text-align:center}
.bs blockquote{margin:0;font-size:30px;line-height:1.3;font-weight:300;letter-spacing:-.01em;color:#e8edf4}
.bs figcaption{margin-top:14px;color:#9aa7b8;font-size:15px}
.bs p{margin:18px 0 0;color:#c3ccd8;font-size:17px}
@media (max-width:900px){.bs{margin-bottom:46px}.bs blockquote{font-size:23px}}
section.next h2{font-size:30px;letter-spacing:-.02em;margin:0 0 20px}
section.next .links{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}section.next .links a:last-child:nth-child(3n+1){grid-column:2}
section.next .links a{display:block;background:var(--card);border:1px solid #243041;border-radius:18px;padding:18px 20px;color:#e8edf4;text-decoration:none}
section.next .links a:hover{border-color:#3a4a60}
section.next .links b{display:block;font-size:16px;margin-bottom:4px}
section.next .links span{color:#9aa7b8;font-size:14px;line-height:1.45}
@media (max-width:900px){section.next .links{grid-template-columns:minmax(0,1fr)}section.next .links a:last-child:nth-child(3n+1){grid-column:auto}}
section.end p{color:var(--dim);font-size:18px;margin:-10px 0 26px}
section.end .ctas{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
footer{max-width:1140px;margin:90px auto 0;padding:28px 0 10px;border-top:1px solid var(--line);display:flex;flex-wrap:wrap;gap:22px;font-size:14px;color:var(--dim)}
footer a{text-decoration:none;color:var(--dim)}
footer a:hover{color:#fff}
footer .lic{margin-left:auto}
section.aboutme{margin:90px 0 0;max-width:760px}
section.aboutme h2{font-size:30px;letter-spacing:-.02em;margin:0 0 16px}
section.aboutme p{font-size:17px;line-height:1.7;color:#c9d6e4;margin:0}
section.aboutme a{color:#fff;text-decoration:underline;text-underline-offset:3px}
.carhead{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:4px 0 6px}
.seg{display:inline-flex;background:#0d141e;border-radius:999px;padding:4px;gap:4px}
.seg button{min-width:84px;height:44px;padding:0 20px;border:0;border-radius:999px;background:none;color:var(--dim);font:inherit;font-size:17px;font-weight:700;cursor:pointer}
.seg button:hover{color:#fff}
.seg button[aria-pressed=true]{background:#e9eef4;color:#0b0f15}
.ctl{display:flex;align-items:center;gap:10px}
.ctl .count{min-width:4.5em;text-align:right;color:var(--dim);font-size:14px;font-variant-numeric:tabular-nums}
.ctl button{width:48px;height:48px;border-radius:50%;border:0;background:#252e3b;color:var(--text);cursor:pointer;display:grid;place-items:center;padding:0}
.ctl button svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}
@media (hover:hover){.ctl button:hover{background:#2f3a4a}}
.ctl .toggle::before{content:"";width:14px;height:16px;border-left:4px solid currentColor;border-right:4px solid currentColor;box-sizing:border-box}
.ctl .toggle[aria-pressed=true]::before{width:0;height:0;margin-left:4px;border-style:solid;border-width:9px 0 9px 15px;border-color:transparent transparent transparent currentColor}
.seg button:focus-visible,.ctl button:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
@media (max-width:520px){.carhead{justify-content:center}.seg{width:100%}.seg button{flex:1}}
.car{position:relative;overflow:hidden}
.car:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
.car .track{display:flex;align-items:flex-start;transition:transform .45s ease}
.car .track[hidden]{display:none}
.car .slide{flex:0 0 100%;min-width:0;padding-top:4px}
.car h3{margin:0 0 10px;font-size:17px}
.car .pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;align-items:start}
.car .pair.three{grid-template-columns:repeat(3,minmax(0,1fr))}.car .pair.three pre{font-size:11.5px}
/* Stacked on a phone, a three-column slide would set the height of every slide; its fixed version is left out there. */
@media (max-width:860px){.car .pair.three>.ok{display:none}}
@media (max-width:860px){.car .pair,.car .pair.three{grid-template-columns:minmax(0,1fr)}.car pre{white-space:pre;overflow-x:auto}.car pre{display:grid}.car pre span{padding-left:0;text-indent:0}}
.car .lbl{font-size:13px;color:var(--dim);margin:0 0 6px}
.car pre{margin:0;font-size:12.5px}
.car pre,.mini pre{counter-reset:l}
.car pre>span::before,.mini pre>span::before{counter-increment:l;content:counter(l);display:inline-block;width:2ch;margin-right:1.2ch;text-indent:0;text-align:right;color:#5f6c7e;user-select:none}
.car pre span{display:block;padding-left:5.2ch;text-indent:-5.2ch}
.car pre span.hit,.mini pre>span.hit{background:rgba(255,107,107,.13);border-radius:3px}
.card pre i{font-style:normal}.card pre .kw{color:#c4a7ff}.card pre .ty{color:#7cc4ff}.card pre .st{color:#a5d6a7}.card pre .nu{color:#f5b87a}.card pre .cm{color:#6b7a90}.card pre .pp{color:#c4a7ff}
.car pre span.add{background:rgba(70,190,110,.14);border-radius:3px}
.card u.bad{text-decoration:underline wavy #ff6b6b;text-decoration-skip-ink:none;text-underline-offset:4px;text-decoration-thickness:1.5px}
.car .msg{margin:8px 2px 0;font:12.5px/1.5 ui-monospace,Menlo,monospace;color:#ff9b9b}
.car .msg.note{color:var(--dim)}
.seg.sm{align-self:flex-start}.seg.sm button{height:36px;min-width:64px;font-size:15px}
.mini[hidden]{display:none}
.mini pre{margin:0}
.mini pre>span{display:block;padding-left:5.2ch;text-indent:-5.2ch}
.mini .err{margin:6px 2px 0;font:12.5px/1.5 ui-monospace,Menlo,monospace}.mini .err.note{color:var(--dim);margin-top:2px}
.mini p.fix{margin:6px 2px 0;font-size:14.5px}
.car .why{margin:10px 2px 0;font-size:15px}
.car .play{margin-top:14px;padding:9px 18px;font-size:14.5px;color:#fff}
.car .play:hover{color:#fff}
@media (prefers-reduced-motion:reduce){.car .track{transition:none}}
@media (max-width:520px){.car pre{font-size:11px;padding:10px 12px}.car .msg{font-size:11.5px}.car .why{font-size:14.5px}}
@media (max-width:900px){
  nav.top .links{display:none}
  .menu{display:block}
  nav.top .right{margin-left:auto}
  .hero h1{font-size:40px}
  .hero p.sub{font-size:17.5px}
  .hero .logos img{width:66px;height:66px}
  .intro{grid-template-columns:1fr;gap:14px}
  .intro h2{font-size:34px}
  /* minmax(0,1fr): a long code line scrolls inside its card instead of widening the page. */
  .grid,.qs{grid-template-columns:minmax(0,1fr)}
  .us{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  .us a{padding:18px;border-radius:18px}
  .card.wide{grid-column:auto}
  .card{min-height:0}
  .stats{grid-template-columns:repeat(2,minmax(0,1fr))}
  .hero{padding:28px 18px 8px}
  .hero h1{font-size:clamp(24px,7.4vw,36px)}
  .hero h1 span{white-space:nowrap}
  .card{padding:22px}
  main.panel{border-radius:30px 30px 0 0;padding:40px 16px 30px;margin-top:18px}
  .demo{padding:0 12px}
  .ex .hd{flex-wrap:wrap}
  .ex .dots{margin-left:0}
  footer .lic{margin-left:0}
}
`;

const card = (title: string, body: string, visual: string, href: string, cta: string, wide: boolean | 3 = false, tall = false) =>
  `<div class="card${wide === 3 ? " full" : wide ? " wide" : ""}${tall ? " tall" : ""}"><h3>${title}</h3>${body ? `<p>${body}</p>` : ""}${visual}<a class="go" href="${href}">${cta}</a></div>`;

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// Backticks in an example's explanation become <code>.
const md = (s: string) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");

// Same share-link format as the playground's Share button: #lang=..&code=d.<base64url of deflate-raw>.
export const playLink = (lang: string, code: string) =>
  `/playground/#lang=${lang}&code=d.${deflateRawSync(Buffer.from(code)).toString("base64url")}`;

// A line that is not in the other pane is marked as removed (before) or added (after).
// Syntax colors for the example code, done here so the page doesn't load a highlighter.
const KEYWORDS = new Set("alignas alignof auto break case catch class co_await co_return co_yield concept const const_cast consteval constexpr constinit continue decltype default delete do dynamic_cast else enum explicit export extern final for friend goto if inline mutable namespace new noexcept nullptr operator override private protected public register reinterpret_cast requires return sizeof static static_assert static_cast struct switch template this thread_local throw try typedef typename typeof union using virtual void volatile while true false NULL".split(" "));
const TYPES = new Set("bool char double float int long short signed unsigned size_t".split(" "));
const RUST_KEYWORDS = new Set("as break const continue crate else enum false fn for if impl in let loop match mod move mut pub ref return self Self static struct trait true type unsafe use where while".split(" "));
const RUST_TYPES = new Set("bool char f32 f64 i8 i16 i32 i64 isize str u8 u16 u32 u64 usize String Vec Option Box Rc RefCell AtomicI32 Ordering".split(" "));
export type Lang = "c" | "cpp" | "rust";
const tokens = (l: string, lang: Lang): [string, string][] => {
  const out: [string, string][] = [];
  if (lang === "rust") {
    // A char literal is one character in quotes; any other ' starts a lifetime ('a).
    const re = /(\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)')|('[A-Za-z_]\w*)|(\b\d[\w.]*)|(\b[A-Za-z_]\w*!)|(\b[A-Za-z_]\w*\b)|(\s+|.)/g;
    for (const m of l.matchAll(re)) {
      const t = m[0];
      out.push([t, m[1] ? "cm" : m[2] ? "st" : m[3] ? "kw" : m[4] ? "nu" : m[5] ? "pp" : m[6] ? (RUST_KEYWORDS.has(t) ? "kw" : RUST_TYPES.has(t) ? "ty" : "") : ""]);
    }
    return out;
  }
  if (/^\s*#/.test(l)) return [[l, "pp"]];
  const re = /(\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d[\w.]*)|(\b(?:std|safe)::\w+|\b_[A-Z]\w*|\b__\w+)|(\b[A-Za-z_]\w*\b)|(\s+|.)/g;
  for (const m of l.matchAll(re)) {
    const t = m[0];
    out.push([t, m[1] ? "cm" : m[2] ? "st" : m[3] ? "nu" : m[4] ? "ty" : m[5] ? (KEYWORDS.has(t) ? "kw" : TYPES.has(t) || /^u?int\w*_t$|^(ptrdiff|ssize)_t$/.test(t) ? "ty" : "") : ""]);
  }
  return out;
};
// One line as HTML, with columns [from, to) (0-based) wrapped in <u class="bad">.
export const lineHtml = (l: string, from = -1, to = -1, lang: Lang = "cpp", cls = "bad") => {
  let html = "", pos = 0;
  for (const [t, c] of tokens(l, lang)) {
    for (let k = 0; k < t.length; ) {
      const inBad = pos + k >= from && pos + k < to;
      const stop = inBad ? to : pos + k < from ? from : Infinity;
      const piece = t.slice(k, Math.min(t.length, stop - pos));
      const span = c ? `<i class="${c}">${esc(piece)}</i>` : esc(piece);
      html += inBad ? `<u class="${cls}">${span}</u>` : span;
      k += piece.length;
    }
    pos += t.length;
  }
  return html || " ";
};
// A whole block of code as HTML. Block comments are found first, since they can span lines.
// marks: line (0-based) to the columns to underline and the class: "bad", or "see" for a place the error also
// names. A line in the margin joins the marked lines when there are several.
export type Mark = [from: number, to: number, cls: "bad" | "see"];
export const blockHtml = (code: string, lang: Lang, marks = new Map<number, Mark>()) => {
  const parts: string[] = [];
  let at = 0;
  const first = Math.min(...marks.keys()), last = Math.max(...marks.keys());
  let line = 0, col = 0;  // where the text being colored starts
  const lines = (s: string) => {
    const html = s.split("\n").map((l, k) => {
      const [from, to, cls] = marks.get(line + k) ?? [-1, -1, "bad"], c = k ? 0 : col, n = line + k;
      const html = l && lineHtml(l, from - c, to - c, lang, cls);
      if (marks.size < 2 || c || n < first || n > last) return html;
      return `<span class="tr${marks.has(n) ? " at" : ""}${n === first ? " top" : n === last ? " end" : ""}">${html}</span>`;
    }).join("\n");
    skip(s);
    return html;
  };
  const skip = (s: string) => {
    const n = s.split("\n").length - 1;
    line += n;
    col = n ? s.length - s.lastIndexOf("\n") - 1 : col + s.length;
  };
  for (const m of code.matchAll(/"(?:[^"\\\n]|\\.)*"|\/\/.*|(\/\*[\s\S]*?\*\/)/g)) {
    if (!m[1]) continue;
    parts.push(lines(code.slice(at, m.index)), m[1].split("\n").map((l) => `<i class="cm">${esc(l)}</i>`).join("\n"));
    skip(m[1]);
    at = m.index + m[1].length;
  }
  return parts.join("") + lines(code.slice(at));
};
// The line tinted red: the one the compiler points at, unless the example names the call that does the damage.
const markedLines = (code: string, [line, col, len]: [number, number, number], lang: Lang = "cpp", hit = line) =>
  code.split("\n").map((l, i) => `<span${i + 1 === hit ? ' class="hit"' : ""}>${i + 1 === line ? lineHtml(l, col - 1, col - 1 + len, lang) : lineHtml(l, -1, -1, lang)}</span>`).join("");

// The "Works on C++ and C" card: one short refused program per language, with its error and the fix. A toggle
// shows one at a time, so the card stays short enough to sit beside the tall card next to it.
const shortExamples = () => `<div class="seg sm" role="group" aria-label="Language">${SHORT_EXAMPLES.map((e, k) =>
  `<button type="button" data-mini="${e.lang}" aria-pressed="${k === 0}">${e.label}</button>`).join("")}</div>
${SHORT_EXAMPLES.map((e, k) => `<div class="mini" data-mini="${e.lang}"${k ? " hidden" : ""}><pre>${markedLines(e.code, e.mark)}</pre>
<p class="err">error: ${esc(e.error)}</p>${e.note ? `<p class="err note">note: ${esc(e.note)}</p>` : ""}<p class="fix">${md(e.fix)}</p></div>`).join("\n")}
<script>
(() => {
  const btns = [...document.querySelectorAll('button[data-mini]')], minis = [...document.querySelectorAll('div.mini')];
  btns.forEach((b) => b.onclick = () => {
    btns.forEach((o) => o.setAttribute('aria-pressed', o === b));
    minis.forEach((m) => m.hidden = m.dataset.mini !== b.dataset.mini);
  });
})();
</script>`;
const codeLines = (code: string, other: string, cls: string) => {
  // A line that only gained or lost its comment is not a change to the code.
  const bare = (l: string) => l.replace(/\s*\/\/.*$/, "");
  const keep = new Set(other.split("\n").map(bare));
  return code.split("\n").map((l) => `<span${keep.has(bare(l)) ? "" : ` class="${cls}"`}>${lineHtml(l)}</span>`).join("");
};

function rewrites(): string {
  const sets = [["cpp", "C++", CXX_EXAMPLES], ["c", "C", C_EXAMPLES]] as const;
  // With three columns (C++, Rust, fixed) the explanation goes under all three, so a narrow column doesn't make the slide tall.
  const track = (set: string, list: Example[], hidden: boolean) => `<div class="track" data-set="${set}" aria-live="off"${hidden ? " hidden" : ""}>
${list.map((e, i) => `<div class="slide" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${list.length}">
<h3>${esc(e.title)}</h3><div class="pair${e.rust ? " three" : ""}">
<div><div class="lbl">Refused</div><pre>${markedLines(e.before, e.mark, "cpp", e.hit)}</pre><p class="msg">error: ${esc(e.error)}</p>${e.note ? `<p class="msg note">note: ${esc(e.note)}</p>` : ""}</div>
${e.rust ? `<div><div class="lbl">Rust, refused the same way</div><pre>${markedLines(e.rust.code, e.rust.mark, "rust")}</pre><p class="msg">${esc(e.rust.error)}</p></div>` : ""}
<div class="ok"><div class="lbl">Accepted</div><pre>${codeLines(e.after, e.before, "add")}</pre>
${e.rust ? "</div></div>" : ""}<p class="why">${md(e.why)}</p><a class="pill dark play" href="${playLink(e.lang, e.before)}">Try it in the playground</a>${e.rust ? "" : "</div></div>"}</div>`).join("\n")}
</div>`;
  return `<div class="carhead"><div class="seg" role="group" aria-label="Language">${sets.map(([s, label], k) => `<button type="button" data-set="${s}" aria-pressed="${k === 0}">${label}</button>`).join("")}</div><div class="ctl"><span class="count" aria-hidden="true"></span><button type="button" class="prev" aria-label="Previous example"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="toggle" aria-label="Pause"></button><button type="button" class="next" aria-label="Next example"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div></div>
<div class="car" tabindex="0" role="region" aria-roledescription="carousel" aria-label="Example rewrites">
${sets.map(([s, , list], k) => track(s, list, k > 0)).join("\n")}
</div>
<script>
(() => {
  const car = document.querySelector('.car'), head = document.querySelector('.carhead');
  const langs = [...head.querySelectorAll('.seg button')];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const count = head.querySelector('.count'), pause = head.querySelector('.toggle');
  let paused = false;
  let track, slides, i = 0, hover = false, timer = 0, seen = false;
  function show(set) {
    for (const el of car.querySelectorAll('[data-set]')) el.hidden = el.dataset.set !== set;
    langs.forEach((b) => b.setAttribute('aria-pressed', b.dataset.set === set));
    track = car.querySelector('.track[data-set="' + set + '"]');
    slides = [...track.children];
    go(0);
  }
  function go(k, user) {
    i = (k + slides.length) % slides.length;
    track.style.transform = 'translateX(' + -100 * i + '%)';
    // The box takes the height of the slide shown, so a short slide doesn't leave a gap above the arrows.
    slides.forEach((s, j) => { s.inert = j !== i; s.setAttribute('aria-hidden', j !== i); });
    count.textContent = (i + 1) + ' / ' + slides.length;
    if (user) { track.setAttribute('aria-live', 'polite'); restart(); }
  }
  function restart() {
    clearInterval(timer);
    if (!seen) return;
    timer = setInterval(() => { if (!paused && !hover && !car.matches(':focus-within') && !document.hidden) go(i + 1); }, 7000);
  }
  langs.forEach((b) => b.onclick = () => { show(b.dataset.set); restart(); });
  // With reduced motion it starts paused, and the button can still start it.
  function setPaused(p) { paused = p; pause.setAttribute('aria-pressed', p); pause.setAttribute('aria-label', p ? 'Play' : 'Pause'); }
  setPaused(still.matches);
  pause.onclick = () => { setPaused(!paused); restart(); };
  head.querySelector('.prev').onclick = () => go(i - 1, true);
  head.querySelector('.next').onclick = () => go(i + 1, true);
  car.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { go(i - 1, true); e.preventDefault(); }
    if (e.key === 'ArrowRight') { go(i + 1, true); e.preventDefault(); }
  });
  car.addEventListener('mouseenter', () => hover = true);
  car.addEventListener('mouseleave', () => hover = false);
  let x0 = null, y0 = 0;
  car.addEventListener('touchstart', (e) => {
    // A sideways swipe on a code box that scrolls moves the code, not the slide.
    const pre = e.target.closest('pre');
    x0 = pre && pre.scrollWidth > pre.clientWidth ? null : e.touches[0].clientX;
    y0 = e.touches[0].clientY;
  }, { passive: true });
  car.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    // Only a mostly sideways swipe changes slides, so scrolling the page still works.
    if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) go(i + (dx < 0 ? 1 : -1), true);
    x0 = null;
  });
  function fit() {
    const all = [...car.querySelectorAll('.slide')];
    const tracks = [...car.querySelectorAll('.track')];
    tracks.forEach((t) => { t.hidden = false; t.style.height = 'auto'; });
    const h = Math.max(...all.map((s) => s.offsetHeight));
    tracks.forEach((t) => { t.style.height = h + 'px'; t.hidden = t !== track; });
  }
  addEventListener('resize', fit);
  show('cpp');
  fit();
  document.fonts && document.fonts.ready.then(fit);
  // The slides change only while the box is across the middle of the screen, and each visit gets the full time.
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; restart(); }, { rootMargin: '-40% 0px' }).observe(car);
})();
</script>`;
}

// Phones have no room for the top links, so they get the docs menu instead.
const phoneMenu = (nav: { group: string; items: [string, string][] }[]) =>
  `<details class="menu"><summary>Menu</summary><div><a href="/playground/">Playground</a>${nav.map((g) =>
    `<h4>${esc(g.group)}</h4>${g.items.map(([slug, title]) => `<a href="/docs/${slug ? slug + "/" : ""}">${esc(title)}</a>`).join("")}`).join("")}</div></details>`;

export function landingHtml(nav: { group: string; items: [string, string][] }[]): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/img/favicon-64.png" type="image/png" sizes="64x64">
<title>Safe C and Safe C++: memory safety checked at compile time</title>
<meta name="description" content="A static analyzer built into Clang that checks C and C++ for memory safety at compile time.">
<meta name="theme-color" content="#0b0f15">
<script>// The playground used to live here; its share links (/#lang=..&code=..) still do.
if (/^#(lang|code)=/.test(location.hash)) location.replace("/playground/" + location.hash);</script>
<style>${CSS}</style>
</head><body>
<div class="glow"></div>
<nav class="top">
<a class="brand" href="/"><img src="/docs/assets/logo-c.svg" alt=""><img src="/docs/assets/logo-cxx.svg" alt=""></a>
<div class="links"><a href="/docs/">Docs</a><a href="/playground/">Playground</a><a href="/docs/evidence/">Evidence</a><a href="/docs/faq/">FAQ</a><a href="/docs/changelog/">Changelog</a></div>
<div class="right"><a class="gh" href="${REPO}" aria-label="GitHub">${GH_ICON}</a><a class="pill light sm" href="/docs/install/">Get started</a>${phoneMenu(nav)}</div>
</nav>

<header class="hero">
<div class="logos"><img src="/docs/assets/logo-c.svg" alt="Safe C"><img src="/docs/assets/logo-cxx.svg" alt="Safe C++"></div>
<h1><span>Memory safe C and C++,</span><br><b><span>checked at compile time</span></b></h1>
<p class="sub">A verifiably safe subset of ISO C and C++. Advanced analysis finds memory bugs at compile time, like Rust.</p>
<div class="ctas"><a class="pill light" href="/playground/">Try it in the browser</a><a class="pill dark" href="/docs/install/">Get started</a></div>
<div class="meta">Alpha · Built on Clang</div>
</header>


<main class="panel"><div class="wrap">
<figure class="bs"><blockquote>&ldquo;Within C++, there is a much smaller and cleaner language struggling to get out.&rdquo;</blockquote>
<figcaption>Bjarne Stroustrup, <cite>The Design and Evolution of C++</cite></figcaption></figure>
<div class="intro"><h2>Make your C and C++ verifiably memory safe.</h2>
<p>Safe C and Safe C++ accept a subset of ISO C and C++ that can be checked. Footguns like <code>new</code>/<code>delete</code>, pointer math, and dangling references are rejected, and each error guides you to a correct, safe replacement.</p></div>

<div class="grid">
${card("Adopt it with no risk", "The analysis can run statically, without replacing your existing toolchain. Run it locally or in CI to get a list of errors, and work through them at your own pace.",
  `<svg class="pipe h" viewBox="0 0 720 230" role="img" aria-label="Your source goes to two compilers. Your usual compiler builds the same object files and binaries as before. safec++ only reads the code and prints errors. No files are generated.">
<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#5b6b82"/></marker></defs>
<rect x="10" y="80" width="150" height="70" rx="12" fill="#1d2736" stroke="#33435a"/>
<text x="85" y="110" class="h">your code</text><text x="85" y="132" class="m">src/*.cpp, src/*.c</text>
<path d="M160 103 C 200 103, 200 52, 236 52" class="ln"/>
<path d="M160 127 C 200 127, 200 178, 236 178" class="ln"/>
<rect x="240" y="20" width="210" height="64" rx="12" fill="#1d2736" stroke="#33435a"/>
<text x="345" y="47" class="h">your compiler</text><text x="345" y="68" class="m">gcc, clang, MSVC, as today</text>
<rect x="240" y="146" width="210" height="64" rx="12" fill="#2a1f12" stroke="#7a4a12"/>
<text x="345" y="173" class="h">safec++ / safecc</text><text x="345" y="194" class="m mono">-fsyntax-only</text>
<path d="M450 52 L 516 52" class="ln"/>
<path d="M450 178 L 516 178" class="ln"/>
<rect x="520" y="20" width="190" height="64" rx="12" fill="#14261c" stroke="#2f6b44"/>
<text x="615" y="47" class="h mono">app.o, app.exe</text><text x="615" y="68" class="m">same as before</text>
<rect x="520" y="146" width="190" height="64" rx="12" fill="#2a1416" stroke="#7a2f36"/>
<text x="615" y="173" class="h">a list of errors</text><text x="615" y="194" class="m">no files generated</text>
</svg><svg class="pipe v" viewBox="0 0 360 300" aria-hidden="true">
<defs><marker id="ahv" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#5b6b82"/></marker></defs>
<rect x="90" y="6" width="180" height="62" rx="12" fill="#1d2736" stroke="#33435a"/>
<text x="180" y="33" class="h">your code</text><text x="180" y="54" class="m">src/*.cpp, src/*.c</text>
<path d="M150 68 C 150 90, 92 86, 92 106" class="ln" marker-end="url(#ahv)"/>
<path d="M210 68 C 210 90, 268 86, 268 106" class="ln" marker-end="url(#ahv)"/>
<rect x="6" y="110" width="172" height="62" rx="12" fill="#1d2736" stroke="#33435a"/>
<text x="92" y="136" class="h">your compiler</text><text x="92" y="157" class="m">as today</text>
<rect x="182" y="110" width="172" height="62" rx="12" fill="#2a1f12" stroke="#7a4a12"/>
<text x="268" y="136" class="h">safec++ / safecc</text><text x="268" y="157" class="m mono">-fsyntax-only</text>
<path d="M92 172 L 92 204" class="ln" marker-end="url(#ahv)"/>
<path d="M268 172 L 268 204" class="ln" marker-end="url(#ahv)"/>
<rect x="6" y="208" width="172" height="62" rx="12" fill="#14261c" stroke="#2f6b44"/>
<text x="92" y="234" class="h mono">app.o, app.exe</text><text x="92" y="255" class="m">same as before</text>
<rect x="182" y="208" width="172" height="62" rx="12" fill="#2a1416" stroke="#7a2f36"/>
<text x="268" y="234" class="h">a list of errors</text><text x="268" y="255" class="m">no files generated</text>
</svg>
<p>Or use it as your compiler. Indexing that can't be proven safe at compile time gets a run-time bounds check. In C++ that is hardened libc++, which Google runs across its production servers at <a href='https://security.googleblog.com/2024/11/retrofitting-spatial-safety-to-hundreds.html'>an average 0.30% cost</a>. In C, our ports range from 0% to 72% (<a href='/docs/performance/'>numbers</a>). Mark a hot function <code>__bounds_proven</code>, in C or C++, and its bounds are proven at compile time, with no checks left. If they can't be proven, the compiler emits an error.</p>
<svg class="pipe h" viewBox="0 0 720 100" role="img" aria-label="Used as your compiler, safec++ or safecc builds your code into object files and binaries with bounds checks.">
<rect x="10" y="18" width="150" height="64" rx="12" fill="#1d2736" stroke="#33435a"/>
<text x="85" y="45" class="h">your code</text><text x="85" y="66" class="m">src/*.cpp, src/*.c</text>
<path d="M160 50 L 236 50" class="ln"/>
<rect x="240" y="18" width="210" height="64" rx="12" fill="#2a1f12" stroke="#7a4a12"/>
<text x="345" y="45" class="h">safec++ / safecc</text><text x="345" y="66" class="m">as your compiler</text>
<path d="M450 50 L 516 50" class="ln"/>
<rect x="520" y="18" width="190" height="64" rx="12" fill="#14261c" stroke="#2f6b44"/>
<text x="615" y="45" class="h mono">app.o, app.exe</text><text x="615" y="66" class="m">with bounds checks</text>
</svg><svg class="pipe v" viewBox="0 0 360 262" aria-hidden="true">
<rect x="90" y="6" width="180" height="62" rx="12" fill="#1d2736" stroke="#33435a"/>
<text x="180" y="33" class="h">your code</text><text x="180" y="54" class="m">src/*.cpp, src/*.c</text>
<path d="M180 68 L 180 96" class="ln" marker-end="url(#ahv)"/>
<rect x="90" y="100" width="180" height="62" rx="12" fill="#2a1f12" stroke="#7a4a12"/>
<text x="180" y="126" class="h">safec++ / safecc</text><text x="180" y="147" class="m">as your compiler</text>
<path d="M180 162 L 180 190" class="ln" marker-end="url(#ahv)"/>
<rect x="90" y="194" width="180" height="62" rx="12" fill="#14261c" stroke="#2f6b44"/>
<text x="180" y="220" class="h mono">app.o, app.exe</text><text x="180" y="241" class="m">with bounds checks</text>
</svg>`, "/docs/install/", "Install", true, true)}
${card("Incremental adoption", "You can gradually adopt Safe C/C++. Adopt one file at a time, or opt code out with the <code>__unsafe</code> annotation.",
  `<pre>__unsafe {\n  <span class="dim">// legacy code, still yours to review</span>\n}</pre>`, "/docs/adopting/", "Adopting")}
${card("Works on C++ and C", "",
  shortExamples(), "/docs/adoption/", "Adopting Safe C")}
${card("A subset, not a new language", "Most fixes are small rewrites into plain ISO C or C++. For example, across <a href='/docs/faq/#how-much-of-a-port-is-new-annotations'>our ports</a>, the two most common errors were taking the address of an object and creating a temporary of a class that holds a borrow. Both have straightforward, safe replacements.",
  rewrites(), "/docs/safe-cxx-rules/", "See the rules", 3)}
${card("Evidence and proof", "The core logic is proven sound in Lean. The implementation is tested against fuzzing, NIST's Juliet suite, real-world rewrites, historical CVEs and user issue reports.",
  `<div class="stats"><a href="https://github.com/safe-c-project/safe-c/tree/main/clang/utils/safe-c/cve"><b>21/21</b><span>real CVEs blocked</span></a><a href="https://github.com/safe-c-project/safe-c/blob/main/safe-c-notes/juliet.md"><b>8,330</b><span>NIST Juliet cases, none missed</span></a><a href="https://github.com/safe-c-project/safe-c/tree/main/safe-c-lean"><b>46/46</b><span>rules proved in Lean</span></a><a href="/docs/evidence/"><b>23</b><span>libraries ported</span></a><a href="https://github.com/safe-c-project/safe-c/tree/main/clang/utils/safe-cxx/p4415"><b>18/18</b><span>C++ Profiles (P4415R0) use-after-free bugs refused, the 19th case is valid C++</span></a><a href="https://github.com/safe-c-project/p3390-vs-fsafe-cxx"><b>173</b><span>Safe C++ proposal (P3390) examples, no memory error accepted</span></a></div>`,
  "/docs/evidence/", "See the evidence", 3)}
</div>

<section class="users"><h2>Independent projects</h2>
<h3>By the project's own maintainer</h3><div class="us">
<a href="https://github.com/jedisct1/libsodium/commit/420990fb868478c2d5a8b366a80d11f319b7249e"><b>libsodium</b><span>Fixed the issues Safe C found</span></a>
<a href="https://github.com/syoyo/tinyexr"><b>tinyexr</b><span>Ported to Safe C</span></a>
<a href="https://github.com/jedisct1/pure-ftpd/commit/6df3a2d47b58bf48be6ce659aeca47b1f83840be"><b>Pure-FTPd</b><span>Fixed the bugs Safe C found</span></a>
</div>
<h3>Experimental ports by other developers</h3><div class="us">
<a href="https://github.com/ramosian-glider/safe-c-linux"><b>Linux kernel</b><span>One developer's port, not by the Linux project. It boots</span></a>
<a href="https://github.com/cristianadam/zlib/tree/safe-c"><b>zlib</b><span>A Safe C port, in a fork</span></a>
<a href="https://github.com/cristianadam/markus"><b>markus</b><span>A Safe C++ port with no <code>__unsafe</code></span></a>
</div><p class="all"><a href="/docs/adopters/">See all projects</a></p></section>

<section class="quotes"><h2>User feedback</h2><div class="qs">
<div class="q"><p>"It's awesome. Yep, it gives you Rust-like safety guarantees using regular C code and annotations, so the code can still compile with any C compiler. The overhead is minimal."</p><div class="who"><a href="https://x.com/jedisct1/status/2134967974297542921">Frank Denis</a>, author of libsodium</div></div>
<div class="q"><p>"safecc uncovered 3 bugs after few hours annotating my code."</p><div class="who"><a href="${REPO}/issues/69#issuecomment-7457656270">Zabrane</a>, on their C code</div></div>
<div class="q"><p>"I think this is very very promising and I found some problems in our code!"</p><div class="who"><a href="${REPO}/issues/79#issuecomment-7514944132">Martin Webrant</a>, running safec++ on his team's codebase</div></div>
<div class="q"><p>"It looks like Safe C++ can be used now."</p><div class="who"><a href="https://cristianadam.eu/20261217/porting-markus-to-safe-cpp/">Cristian Adam</a>, after porting his 9,000-line Markdown library</div></div>
<div class="q"><p>"Super cool"</p><div class="who"><a href="https://x.com/filpizlo/status/2128330301906796618">Filip Pizło</a>, creator of Fil-C</div></div>
</div></section>

<section class="end"><h2>Try it on your code</h2><p>Try it with no change to your existing toolchain and no risk. Install it and run <code>safec++ -fsyntax-only</code> for C++ and <code>safecc -fsyntax-only</code> for C.</p>
<div class="ctas"><a class="pill light" href="/docs/install/">Install</a><a class="pill dark" href="/playground/">Try it in the browser first</a></div></section>

<section class="next"><h2>What's next?</h2><div class="links">
<a href="/docs/how-it-works/"><b>How it works</b><span>The borrow checker, lifetimes, bounds and the rules behind them.</span></a>
<a href="/docs/memory-safety/"><b>Memory safety rules</b><span>The 11 rules, with code each one refuses and code it accepts.</span></a>
<a href="/docs/adoption-cxx/"><b>Adopting Safe C++</b><span>Move a C++ codebase over one file at a time.</span></a>
<a href="/docs/adoption/"><b>Adopting Safe C</b><span>Annotations and the order to add them in a C codebase.</span></a>
<a href="/docs/comparison/"><b>Compared to other approaches</b><span>Rust, Fil-C, Circle, profiles and more.</span></a>
<a href="/docs/evidence/"><b>Evidence</b><span>Real CVEs blocked, NIST Juliet, Lean proofs, ported libraries.</span></a>
<a href="/docs/faq/"><b>FAQ</b><span>Annotations, aliasing, performance, and how it compares to Carbon.</span></a>
</div></section>

<section class="aboutme"><h2>About</h2><p>Made by Chad Smith, LLVM contributor and creator of <a href="https://github.com/cs01/gdbgui">gdbgui</a> and <a href="https://github.com/pypa/pipx">pipx</a>. I created it after over a decade of frustration and unease shipping C and C++ for avionics, and at scale at Meta. This is the experience I always felt C and C++ developers deserved, and I am thrilled to finally deliver it. It builds on years of work by the LLVM community, including Clang's lifetime analysis, <code>-fbounds-safety</code> and thread safety analysis, and on ideas from Rust and Sean Baxter's Circle. Thanks for checking this project out. Please consider <a href="https://github.com/safe-c-project/safe-c/issues">filing issues</a> to improve things or to share success stories; I'd love to hear both. If you would like to follow me, I can be found on <a href="https://github.com/cs01">GitHub</a> and <a href="https://x.com/cs01_software">X</a>.</p></section>

<footer><a href="/docs/">Docs</a><a href="/playground/">Playground</a><a href="/docs/evidence/">Evidence</a><a href="/docs/faq/">FAQ</a><a href="/docs/changelog/">Changelog</a><a href="${REPO}">GitHub</a><a href="https://discord.gg/4ncnTQExnV">Discord</a><a href="${REPO}/issues/new?template=hole.md">Report a memory safety bug</a><span class="lic">Apache 2.0 with LLVM Exceptions</span></footer>
</div></main>
</body></html>
`;
}
