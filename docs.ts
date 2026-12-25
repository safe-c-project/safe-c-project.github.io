// Builds the docs into <out>/docs/ from a safe-c checkout: the README's long sections become guide pages
// and every safe-c-docs/*.md becomes /docs/<name>/. The safe-c repo stays the one source; this only renders it.
// Links are rewritten: README #anchors go to the page that holds them, safe-c-docs links to their pages,
// anything else in the repo to GitHub.
import { SEARCH_BUTTON, SEARCH_CSS, SEARCH_DIALOG, SEARCH_JS, sections, type Entry } from "./search";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, posix } from "node:path";
import { blockHtml, landingHtml, type Lang, type Mark } from "./landing";
import { EXCLUSIVITY_CSS, exclusivityHtml } from "./exclusivity";

const REPO = "https://github.com/safe-c-project/safe-c";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
// Compiler output: the words error, warning and note, and the line of carets under the code.
const outputHtml = (s: string) => esc(s).replace(/^([^|\n]*?)\b(error|warning):/gm, '$1<i class="er">$2:</i>').replace(/^([^|\n]*?)\bnote:/gm, '$1<i class="cm">note:</i>')
  .replace(/^(\s*\|\s*)([~^][~^ ]*)$/gm, '$1<i class="er">$2</i>');
// Syntax colors are added here, so the pages don't load a highlighter.
// The code that each error and note in the compiler output points at, as columns of a line of the code above it.
// Where the output quotes the line, the line is found by its text (the code shown can leave out lines the compiler saw).
// The call that frees or moves the memory is the red one, even though the error is reported where the borrow starts.
const DAMAGE = /note: this call may move or free/;
const errorMarks = (code: string, output: string) => {
  const marks = new Map<number, Mark>(), src = code.split("\n"), out = output.split("\n");
  const bare = (l: string) => l.replace(/\s*\/\/.*$/, "").replace(/^\s*return /, "").trim();
  const damage = out.some((l) => DAMAGE.test(l));
  out.forEach((l, k) => {
    const m = l.match(/^example\.\w+:(\d+):(\d+): (error|note):/);
    if (!m) return;
    const quoted = out[k + 1]?.match(/^\s*\d+ \| (.*)$/), caret = out[k + 2]?.match(/^\s*\| (.*)$/)?.[1];
    if (m[3] === "note" && !quoted) return;
    const n = quoted ? src.findIndex((s) => bare(s) !== "" && bare(s) === bare(quoted[1])) : +m[1] - 1;
    if (n < 0 || src[n] === undefined || marks.has(n)) return;
    const shift = quoted ? src[n].indexOf(bare(src[n])) - quoted[1].indexOf(bare(src[n])) : 0;
    const range = caret?.match(/[~^]+/);
    const from = (range && range[0].length > 1 ? range.index! : +m[2] - 1) + shift;
    // A name, '*p', or a bracket and what it holds: one character is hard to see.
    const word = src[n].slice(from).match(/^(?:\*?\w+(?:::\w+)*(?:\[[^[\]]*\])?|\([^()]*\)|\[[^[\]]*\])/)?.[0].length ?? 1;
    const red = damage ? DAMAGE.test(l) : m[3] === "error";
    marks.set(n, [from, from + (range && range[0].length > 1 ? range[0].length : word), red ? "bad" : "see"]);
  });
  return marks;
};
// A source and assembly listing: "source │ asm" per line, a '*' before an instruction the compiler added to stop the
// program. A line with no source of its own (one statement, several instructions) has no line number.
const listingHtml = (text: string, lang: Lang) => {
  const rows = text.replace(/\n$/, "").split("\n").map((l) => l.split(" │"));
  const src = blockHtml(rows.map((r) => r[0]!.trimEnd()).join("\n"), lang).split("\n");
  let n = 0;
  return `<div class="asm"><table><tbody>${rows.map(([a, b = ""], i) => {
    const added = /^\s*\*/.test(b), asm = b.replace(/^\s\*?\s*/, "").trim().replace(/&/g, "&amp;").replace(/</g, "&lt;");
    return `<tr${added ? ' class="added"' : ""}><td>${a!.trim() ? ++n : ""}</td><td>${src[i] ?? ""}</td><td>${added ? "* " : "  "}${asm}</td></tr>`;
  }).join("")}</tbody></table></div>`;
};
// Each line of a C or C++ block is numbered. A refused example (compiler output follows it) has its bad line
// tinted red, and the lines its accepted version adds are green.
const highlight = (html: string) => {
  let refused: { text: string; end: number } | undefined;
  return html.replace(/<pre><code class="language-(c|cpp|rust|text)">([\s\S]*?)<\/code><\/pre>(?=(?:\s*<pre><code class="language-text">([\s\S]*?)<\/code>)?)/g, (_, lang, code, output, at: number) => {
    // Messages wrap, unless a caret line has to stay under its code.
    if (code.includes(" │")) return listingHtml(unesc(code), lang as Lang);
    if (lang === "text") return `<pre${/^\s*\d*\s*\|/m.test(code) ? "" : ' class="wrap-msg"'}><code class="language-text">${outputHtml(unesc(code))}</code></pre>`;
    const text = unesc(code).replace(/\n$/, "");
    const marks = output && /\berror:/.test(output) ? errorMarks(text, unesc(output)) : undefined;
    const bare = (l: string) => l.replace(/\s*\/\/.*$/, "").trim();
    const old = !marks && refused && !/<h[1-4]/.test(html.slice(refused.end, at)) ? new Set(refused.text.split("\n").map(bare)) : undefined;
    if (marks) refused = { text, end: at };
    const src = text.split("\n");
    const lines = blockHtml(text, lang as Lang, marks).split("\n").map((l, i) => {
      const bad = marks?.get(i), cls = bad && (bad[2] ?? "bad") === "bad" ? " hit" : old && bare(src[i]!) && !old.has(bare(src[i]!)) ? " add" : "";
      return `<span class="l${cls}">${l}</span>`;
    }).join("\n");
    return `<pre class="num"><code class="language-${lang}">${lines}\n</code></pre>`;
  });
};
// The "Instead of | Write" tables: the underline shows where the error is, so its text leaves the position out.
const instead = (html: string) => html.replace(/<table class="instead">[\s\S]*?<\/table>/g, (t) => t.replace(/example\.\w+:\d+:\d+: /g, "").replace(/ class="num"/g, ""));
const md = (text: string) => instead(highlight(Bun.markdown.html(text, { headings: { ids: true } })));

// README h2 sections -> guide pages. The first entry is /docs/ itself and also gets the README intro.
const GUIDE: { slug: string; title: string; sections: string[] }[] = [
  { slug: "", title: "Introduction", sections: ["Features", "Motivation", "Overview"] },
  { slug: "install", title: "Install", sections: ["How to try it"] },
  { slug: "how-it-works", title: "How it works", sections: ["How it works"] },
  { slug: "adopting", title: "Adopting", sections: ["Adopting"] },
  { slug: "performance", title: "Performance", sections: ["Performance"] },
  { slug: "evidence", title: "Evidence", sections: ["Evidence", "Report a memory safety bug"] },
  { slug: "comparison", title: "Comparison", sections: ["Comparison", "Related work"] },
  { slug: "faq", title: "FAQ", sections: ["FAQ"] },
];
// README sections the site replaces with its own navigation.
const DROPPED = new Set(["Table of contents", "Docs"]);

export const NAV: { group: string; items: [string, string][] }[] = [
  { group: "Guide", items: GUIDE.filter((g) => g.slug !== "evidence").flatMap((g): [string, string][] => g.slug === "how-it-works" ? [[g.slug, g.title], ["bounds", "Bounds checking"], ["linking", "Linking"]] : [[g.slug, g.title]]) },
  { group: "Safety", items: [["memory-safety", "Memory safety rules"], ["trust-model", "Trust model"], ["evidence", "Evidence"]] },
  // Both languages have the same entries, plus the Circle comparison.
  { group: "Safe C", items: [["errors-c", "Errors and fixes"], ["annotations", "Annotations"], ["types", "Using libraries"], ["trusted-c", "Trusted code"], ["adoption", "Adopting"]] },
  { group: "Safe C++", items: [["errors", "Errors and fixes"], ["annotations-cxx", "Annotations"], ["libraries-cxx", "Using libraries"], ["safe-cxx-trusted", "Trusted code"], ["adoption-cxx", "Adopting"], ["vs-circle", "Compared to Circle"]] },
  { group: "Project", items: [["adopters", "Independent projects"], ["building", "Building"], ["changelog", "Changelog"]] },
];

// css: extra styles for this page only.
type Page = { slug: string; title: string; html: string; source: string; css?: string };

const CSS = `
:root{--navy:#0b2540;--blue:#00599c;--blue2:#004482;--sky:#659ad2;--lock:#f7931e;--lock2:#c96f00;--ink:#14212e;--muted:#5b6b7b;--line:#dbe3ec;--code:#f3f6f9}
*{box-sizing:border-box}
body{margin:0;background:#fff;color:var(--ink);font:16px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif}
a{color:var(--blue);text-underline-offset:2px}
a:hover{color:var(--lock2)}
.top{background:var(--navy);color:#fff;position:sticky;top:0;z-index:10}
.top .in{max-width:1240px;margin:0 auto;padding:10px 20px;display:flex;align-items:center;gap:14px}
.brand{display:flex;align-items:center;gap:6px;color:#fff;text-decoration:none;font-weight:700;font-size:17px;letter-spacing:.2px}
.brand img{width:30px;height:30px}
.brand span{margin-left:6px}
.top nav{margin-left:auto;display:flex;gap:20px;align-items:center;font-size:15px}
.top nav a{color:#c9d6e4;text-decoration:none}
.top nav a:hover,.top nav a.on{color:#fff}
.gh{display:flex;align-items:center;gap:6px}
.gh svg{width:18px;height:18px;fill:currentColor}
.wrap{max-width:1240px;margin:0 auto;display:grid;grid-template-columns:230px minmax(0,1fr);gap:48px;padding:0 20px}
.side summary{display:none}
.side{position:sticky;top:58px;align-self:start;max-height:calc(100vh - 58px);overflow:auto;padding:28px 0 40px;font-size:14.5px}
.side h4{margin:22px 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
.side h4:first-child{margin-top:0}
.side a{display:block;padding:3px 0;color:var(--ink);text-decoration:none}
.side a:hover{color:var(--blue)}
.side a.on{color:var(--lock2);font-weight:650}
main{min-width:0;padding:28px 0 80px;max-width:860px}
main h1{font-size:34px;line-height:1.2;margin:4px 0 20px;color:var(--navy)}
main h2{font-size:25px;line-height:1.3;margin:44px 0 12px;color:var(--navy);padding-bottom:6px;border-bottom:1px solid var(--line)}
main h3{font-size:19px;margin:32px 0 8px;color:var(--navy)}
main h2 a.anchor,main h3 a.anchor{visibility:hidden;margin-left:6px;color:var(--sky);text-decoration:none}
main h2:hover a.anchor,main h3:hover a.anchor{visibility:visible}
code{font:13.5px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--code);padding:2px 5px;border-radius:5px}
pre{background:var(--navy);color:#e6edf3;padding:14px 16px;border-radius:10px;overflow-x:auto;line-height:1.5}
pre code{background:none;padding:0;color:inherit;font-size:13px}
pre.wrap-msg{white-space:pre-wrap;overflow-wrap:anywhere}pre i{font-style:normal}pre .kw,pre .pp{color:#c4a7ff}pre .ty{color:#7cc4ff}pre .st{color:#a5d6a7}pre .nu{color:#f5b87a}pre .cm{color:#8b9cb2}pre .er{color:#ff9d94;font-weight:600}pre u.bad{text-decoration:underline wavy #ff6b6b;text-decoration-skip-ink:none;text-underline-offset:4px;text-decoration-thickness:1.5px}
pre u.see{text-decoration:underline solid #e6edf3;text-decoration-skip-ink:none;text-underline-offset:4px;text-decoration-thickness:1.5px}
.instead pre{white-space:pre-wrap;overflow-wrap:anywhere}.instead tr.code th{background:#e8eef5;font-size:15px;scroll-margin-top:70px}
@media (max-width:860px){pre.num{white-space:pre-wrap;overflow-wrap:anywhere}}
main table.instead{display:table;table-layout:fixed;width:100%}.instead td{vertical-align:top;padding:10px;width:50%}.instead pre{margin:0;padding:10px 12px;font-size:13px}.instead pre.wrap-msg{margin-top:6px;background:none;color:#b3261e;padding:0 2px;border:0;font-size:13px}.instead pre.wrap-msg .er{color:#b3261e;font-weight:700}.instead .l::before{display:none}.instead p{margin:0 0 6px}.instead p a{font-size:13px}.instead pre+p{margin-top:8px;font-size:14.5px;line-height:1.5}
@media (max-width:760px){main table.instead,.instead tbody,.instead tr,.instead td{display:block;width:auto}.instead tr:first-child{display:none}.instead td{border-bottom:0}.instead td+td{border-top:0}.instead tr.code th{display:block}.instead tr.code td::before{display:none}.instead td::before{content:"Instead of";display:block;font-weight:700;margin-bottom:6px}.instead td+td::before{content:"Write"}.instead tr{border-bottom:1px solid var(--line)}}
pre.num{counter-reset:l}pre.num code{display:inline-block;min-width:100%}
pre .l{display:inline-block;min-width:100%}
pre .l::before{counter-increment:l;content:counter(l);display:inline-block;width:2ch;margin-right:1.8ch;text-align:right;color:#6c8099;user-select:none}
pre .l.hit{background:rgba(255,107,107,.17)}pre .l.add{background:rgba(70,190,110,.17)}
pre .tr{position:relative}pre .tr::before{content:"";position:absolute;left:-9px;top:-3px;height:24.5px;border-left:1.5px solid #9fb0c3}
pre .tr.top::before{top:7px;height:14.5px}pre .tr.end::before{height:10px}
pre .tr.at::after{content:"";position:absolute;left:-9px;top:7px;width:6px;border-top:1.5px solid #9fb0c3}
blockquote{margin:16px 0;color:var(--muted);font-style:italic}
table{border-collapse:collapse;margin:16px 0;font-size:14.5px;display:block;overflow-x:auto}
.asm{background:#0b2540;color:#e6edf5;border-radius:8px;overflow-x:auto;margin:16px 0;padding:10px 0}
.asm table{display:table;margin:0;width:100%;border:0;font:13px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.asm td{border:0;padding:0 12px;white-space:pre;background:none}
.asm td:first-child{width:1%;text-align:right;color:#7f93a8;padding-right:0;user-select:none}
.asm td:last-child{border-left:1px solid #2c4a68;color:#a9c7e8}
.asm i{font-style:normal}.asm .kw,.asm .pp{color:#c4a7ff}.asm .ty{color:#7cc4ff}.asm .nu{color:#f5b87a}.asm .cm{color:#8b9cb2}
.asm .added td:last-child{background:#6b1f2a;color:#ffdada}
@media (max-width:860px){.asm table{font-size:10.5px}.asm td{padding:0 6px}}
th,td{border:1px solid var(--line);padding:7px 12px;text-align:left;vertical-align:top}
th{background:var(--code);color:var(--navy)}
img{max-width:100%;height:auto}
.hero{text-align:center;padding:26px 0 10px}
.hero .logos img{width:92px;height:92px;margin:0 6px}
.hero h1{font-size:40px;margin:6px 0 8px}
.hero .badge{display:inline-block;margin-top:14px;font-size:14px;color:var(--muted);letter-spacing:.02em}
.hero .tag{font-size:19px;color:var(--muted);max-width:640px;margin:0 auto 22px}
.btns{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-bottom:10px}
.btn{display:inline-block;padding:10px 20px;border-radius:8px;font-weight:650;text-decoration:none}
.btn.go{background:var(--lock);color:var(--navy)}
.btn.go:hover{background:var(--lock2);color:#fff}
.btn.alt{background:var(--blue);color:#fff}
.btn.alt:hover{background:var(--blue2);color:#fff}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin:30px 0 8px}
.stats a{display:block;background:var(--navy);color:#fff;border-radius:12px;padding:18px 16px;text-decoration:none;text-align:center}
.stats a:hover{background:#12355c;color:#fff}
.stats b{display:block;font-size:30px;line-height:1.1;color:var(--lock)}
.stats span{display:block;font-size:13.5px;color:#c9d6e4;margin-top:6px}
.cta{margin-top:56px;background:var(--navy);color:#fff;border-radius:16px;padding:30px 28px;text-align:center}
.cta h2{color:#fff;border:0;margin:0 0 6px;font-size:26px}
.cta p{color:#c9d6e4;margin:0 0 18px}
.foot{margin-top:28px;padding-top:16px;border-top:1px solid var(--line);font-size:14px;color:var(--muted);display:flex;gap:18px;flex-wrap:wrap}
.foot a{color:var(--muted)}
.foot .about{flex-basis:100%;margin:4px 0 0}
.next{display:flex;justify-content:space-between;gap:12px;margin-top:40px}
.next a{text-decoration:none;font-weight:600}
@media (max-width:860px){
  .stats{grid-template-columns:repeat(2,1fr)}
  .wrap{grid-template-columns:minmax(0,1fr);gap:0}
  .side{position:static;max-height:none;padding:10px 0;border-bottom:1px solid var(--line)}
  .side summary{display:block;cursor:pointer;font-weight:650;color:var(--navy)}
  .side[open] .links{columns:2;column-gap:24px;padding-top:8px}
  .side h4{break-after:avoid}
  .top .in{padding:10px 14px;gap:10px}
  .top nav{gap:14px;font-size:14px}
  .brand img{width:26px;height:26px}
  .brand span{display:none}
  pre code{font-size:12px}
  .hero .logos img{width:72px;height:72px}
  main h1,.hero h1{font-size:28px}
}
`;

const GH_ICON = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>`;

const url = (slug: string) => (slug ? `/docs/${slug}/` : "/docs/");

function shell(p: Page, order: Page[]): string {
  const side = NAV.map((g) => `<h4>${g.group}</h4>` + g.items.map(([s, t]) =>
    `<a href="${url(s)}"${s === p.slug ? ' class="on"' : ""}>${esc(t)}</a>`).join("")).join("");
  const i = order.findIndex((o) => o.slug === p.slug);
  const prev = i > 0 ? order[i - 1] : undefined, next = i >= 0 ? order[i + 1] : undefined;
  const pn = i < 0 ? "" : `<div class="next"><span>${prev ? `<a href="${url(prev.slug)}">Previous: ${esc(prev.title)}</a>` : ""}</span><span>${next ? `<a href="${url(next.slug)}">Next: ${esc(next.title)}</a>` : ""}</span></div>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/img/favicon-64.png" type="image/png" sizes="64x64">
<title>${esc(p.slug ? `${p.title} · Safe C and Safe C++` : "Safe C and Safe C++")}</title>
<meta name="description" content="A Clang that refuses memory-unsafe C and C++ at compile time.">
<style>${CSS}${SEARCH_CSS}${p.css ?? ""}</style>
</head><body>
<header class="top"><div class="in">
<a class="brand" href="/"><img src="/docs/assets/logo-c.svg" alt=""><img src="/docs/assets/logo-cxx.svg" alt=""><span>Safe C and Safe C++</span></a>
${SEARCH_BUTTON}<nav><a href="/docs/" class="on">Docs</a><a href="/playground/">Playground</a><a href="https://discord.gg/4ncnTQExnV">Discord</a><a class="gh" href="${REPO}">${GH_ICON}GitHub</a></nav>
</div></header>
<div class="wrap"><details class="side"><summary>Menu</summary><div class="links">${side}</div></details>
<script>if(matchMedia("(min-width:861px)").matches)document.querySelector("details.side").open=true</script>
<main>${p.html}${pn}
<div class="cta"><h2>Try it on your code</h2><p>Try it with no change to your existing toolchain and no risk. Install it and run <code style="background:#13263b;color:#e6edf3">safec++ -fsyntax-only -fsafe-c-bounds=proven</code> for C++ and <code style="background:#13263b;color:#e6edf3">safecc -fsyntax-only -fsafe-c-bounds=proven</code> for C.</p>
<div class="btns"><a class="btn go" href="/docs/install/">Install</a><a class="btn alt" href="/playground/">Try it in the browser first</a></div></div>
<div class="foot"><a href="${REPO}/${p.source.endsWith(".md") ? "edit" : "tree"}/main/${p.source}">Edit this page on GitHub</a><a href="${REPO}">Star the repo</a><a href="https://discord.gg/4ncnTQExnV">Chat on Discord</a><a href="${REPO}/issues/new?template=hole.md">Report a memory safety bug</a><p class="about">Made by Chad Smith, LLVM contributor and creator of <a href="https://github.com/cs01/gdbgui">gdbgui</a> and <a href="https://github.com/pypa/pipx">pipx</a>. I created it after over a decade of frustration and unease shipping C and C++ for avionics, and at scale at Meta. This is the experience I always felt C and C++ developers deserved, and I am thrilled to finally deliver it. It builds on years of work by the LLVM community, including Clang's lifetime analysis, <code>-fbounds-safety</code> and thread safety analysis, and on ideas from Rust and Sean Baxter's Circle. Thanks for checking this project out. Please consider <a href="https://github.com/safe-c-project/safe-c/issues">filing issues</a> to improve things or to share success stories; I'd love to hear both. If you would like to follow me, I can be found on <a href="https://github.com/cs01">GitHub</a> and <a href="https://x.com/cs01_software">X</a>.</p></div>
</main></div>
${SEARCH_DIALOG}<script>${SEARCH_JS}</script>
</body></html>
`;
}

// Adds a hover "#" link to h2/h3 so sections can be linked.
const anchors = (html: string) => html.replace(/<(h[23]) id="([^"]+)">([\s\S]*?)<\/\1>/g,
  (_, h, id, inner) => `<${h} id="${id}">${inner}<a class="anchor" href="#${id}" aria-label="Link to this section">#</a></${h}>`);

export function buildDocs(repo: string, out: string): number {
  const dir = join(out, "docs");
  mkdirSync(dir, { recursive: true });
  cpSync(join(repo, "safe-c-docs", "assets"), join(dir, "assets"), { recursive: true });

  // The long guide: safe-c-docs/guide.md (the README is a short storefront that links here); older
  // checkouts keep it all in README.md. Rendered whole once so heading ids are deduplicated exactly
  // as GitHub does (#safe-c-1).
  const GUIDE_SRC = existsSync(join(repo, "safe-c-docs", "guide.md")) ? "safe-c-docs/guide.md" : "README.md";
  const readme = md(readFileSync(join(repo, GUIDE_SRC), "utf8"));
  const parts = readme.split(/(?=<h2 id=")/);
  const intro = parts.shift()!;
  const byTitle = new Map<string, string>();
  for (const part of parts) {
    const t = part.match(/^<h2 id="[^"]+">([\s\S]*?)<\/h2>/)![1]!.replace(/<[^>]+>/g, "");
    byTitle.set(t, part);
  }
  for (const t of byTitle.keys())
    if (!DROPPED.has(t) && !GUIDE.some((g) => g.sections.includes(t)))
      throw new Error(`${GUIDE_SRC} section "${t}" is on no docs page: add it to GUIDE in docs.ts or to DROPPED`);

  const pages: Page[] = [];
  const idPage = new Map<string, string>(); // README heading id -> page slug
  for (const g of GUIDE) {
    let html = g.sections.map((s) => {
      const part = byTitle.get(s);
      if (!part) throw new Error(`${GUIDE_SRC} has no "## ${s}" section`);
      return part;
    }).join("");
    if (g.slug === "") {
      // The README top minus what the landing page already shows (logos, title, tagline, screenshots).
      const rest0 = intro.replace(/^[\s\S]*?<\/h1>\s*<p>[\s\S]*?<\/p>/, "");
      const rest = rest0.replace(/<p align="center">\s*<img src="[^"]*error-c\.svg"[\s\S]*?<\/p>\s*/, "");
      if (rest === rest0) throw new Error("docs intro: the README intro no longer has the error screenshots to drop");
      html = `<h1>Introduction</h1>${rest}${html}`;
    } else if (g.sections.length === 1 || g.sections[0] === g.title) {
      // The first section is named like the page: it becomes the title, not a second heading under it.
      html = html.replace(/^<h2 id="([^"]+)">([\s\S]*?)<\/h2>/, `<h1 id="$1">$2</h1>`);
    } else {
      html = `<h1>${esc(g.title)}</h1>${html}`;
    }
    if (g.slug === "faq") {
      // A contents list built from the headings so it can never drift from them: ### groups, #### questions.
      const hs = [...html.matchAll(/<h([34]) id="([^"]+)">([\s\S]*?)<\/h\1>/g)];
      if (!hs.some((m) => m[1] === "4")) throw new Error("docs faq: no #### questions to list");
      let toc = "";
      for (const [, level, id, text] of hs) {
        if (level === "3") toc += `${toc ? "</ul></li>" : ""}<li><a href="#${id}"><b>${text}</b></a><ul>`;
        else toc += `<li><a href="#${id}">${text}</a></li>`;
      }
      html = html.replace(/<h3 id="/, `<ul class="faq-toc">${toc}</ul></li></ul><h3 id="`);
    }
    for (const m of html.matchAll(/\sid="([^"]+)"/g)) if (!idPage.has(m[1]!)) idPage.set(m[1]!, g.slug);
    pages.push({ slug: g.slug, title: g.title, html, source: GUIDE_SRC });
  }

  const docNames = readdirSync(join(repo, "safe-c-docs")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)).filter((n) => n !== "guide");
  for (const name of docNames) {
    const text = readFileSync(join(repo, "safe-c-docs", name + ".md"), "utf8");
    // The older memory-safety.md, with Rust next to each rule, has its own layout (exclusivity.ts).
    const custom = name === "memory-safety" && text.includes("<!-- example:");
    let html = custom ? exclusivityHtml(text, md) : md(text);
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
    const title = h1 ? h1[1]!.replace(/<[^>]+>/g, "") : name;
    pages.push({ slug: name, title, html, source: `safe-c-docs/${name}.md`, css: custom ? EXCLUSIVITY_CSS : undefined });
  }

  const relDir = join(repo, "safe-c-docs", "releases");
  if (existsSync(relDir)) {
    const ver = (f: string) => f.match(/v(\d+)\.(\d+)\.(\d+)/)!.slice(1).map(Number);
    const rels = readdirSync(relDir).filter((f) => /^safe-c-v\d+\.\d+\.\d+\.md$/.test(f))
      .sort((a, b) => { const x = ver(a), y = ver(b); return y[0]! - x[0]! || y[1]! - x[1]! || y[2]! - x[2]!; });
    const body = rels.map((f) => {
      const tag = f.slice(0, -3), v = tag.replace("safe-c-", "");
      // Each file has its own "What changed" heading; the version heading replaces it.
      const html = md(readFileSync(join(relDir, f), "utf8")).replace(/<h2[^>]*>What changed<\/h2>\s*/, "");
      // Sections inside a release sit one level under its version, with ids unique across releases.
      const nested = html.replace(/<(\/?)h([2-5])( id="([^"]+)")?>/g, (_m, close, n, _i, id) =>
        close ? `</h${+n + 1}>` : `<h${+n + 1}${id ? ` id="${v}-${id}"` : ""}>`);
      return `<h2 id="${v}">${v} <a href="${REPO}/releases/tag/${tag}" style="font-size:15px;font-weight:400">release and downloads</a></h2>${nested}`;
    }).join("");
    pages.push({ slug: "changelog", title: "Changelog", html: `<h1>Changelog</h1>${body}`, source: "safe-c-docs/releases" });
  }

  // Rewrites one link found in a page whose source file is `source` (a repo path).
  const fix = (raw: string, source: string): string => {
    if (/^([a-z][a-z0-9+.-]*:|\/\/|\/)/i.test(raw)) return raw;
    const [path, hash] = raw.split("#", 2) as [string, string | undefined];
    const h = hash ? "#" + hash : "";
    if (path === "") {
      if (source !== GUIDE_SRC) return raw;
      const slug = idPage.get(hash!);
      return slug === undefined ? raw : url(slug) + h;
    }
    const target = posix.normalize(posix.join(posix.dirname(source), path));
    if (target === GUIDE_SRC || target === "README.md") {
      if (!hash) return "/docs/";
      const slug = idPage.get(hash);
      return slug === undefined ? `${REPO}#${hash}` : url(slug) + h;
    }
    const m = target.match(/^safe-c-docs\/([^/]+)\.md$/);
    if (m && docNames.includes(m[1]!)) return url(m[1]!) + h;
    if (target.startsWith("safe-c-docs/assets/")) return "/docs/assets/" + target.slice("safe-c-docs/assets/".length);
    const kind = existsSync(join(repo, target)) && !target.includes(".") ? "tree" : "blob";
    return `${REPO}/${kind}/main/${target}${h}`;
  };

  const order = pages.filter((p) => NAV.some((g) => g.items.some(([s]) => s === p.slug)));
  order.sort((a, b) => {
    const idx = (s: string) => NAV.flatMap((g) => g.items.map(([x]) => x)).indexOf(s);
    return idx(a.slug) - idx(b.slug);
  });
  const index: Entry[] = [];
  for (const p of pages) {
    p.html = anchors(p.html.replace(/\s(href|src)="([^"]*)"/g, (_, attr, v) => ` ${attr}="${esc(fix(v.replace(/&amp;/g, "&"), p.source))}"`));
    const d = p.slug ? join(dir, p.slug) : dir;
    mkdirSync(d, { recursive: true });
    writeFileSync(join(d, "index.html"), shell(p, order));
    index.push(...sections(url(p.slug), p.title, p.html));
  }
  writeFileSync(join(dir, "search.json"), JSON.stringify(index));
  // The landing page is the site root.
  writeFileSync(join(out, "index.html"), landingHtml(NAV));
  return pages.length;
}
