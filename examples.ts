// The example viewer on the docs home: classic memory bugs, what plain clang says, what safecc /
// safec++ says, and the small rewrite into the checked ISO C / C++ subset that makes it compile.
// The messages were copied from real compiler runs (clang -Wall -Wextra -fsyntax-only, then
// -fsafe-c / -fsafe-cxx), and each "after" version was compiled with -fsafe-c / -fsafe-cxx with no
// errors; rerun them when an error's wording changes.
type Example = {
  title: string; rewrite: string; lang: "c" | "cpp"; file: string; code: string;
  bad: [line: number, text: string][]; // 1-based line, exact text to underline
  plain: string; safe: string;
  diff: string[]; // "-old line" / "+new line"
};

const NO_WARN = "compiles, no warnings";

export const EXAMPLES: Example[] = [
  {
    title: "Reference kept across push_back", rewrite: "an index instead of a reference", lang: "cpp", file: "scores.cpp",
    code: `#include <vector>

int main() {
    std::vector<int> scores = {1, 2, 3};
    int& best = scores[0];
    scores.push_back(4);   // may move the elements
    return best;
}`,
    bad: [[5, "int& best = scores[0]"], [7, "best"]],
    plain: NO_WARN,
    safe: "error: 'best' points into 'scores', which a later call may move or free before 'best' is used",
    diff: ["-    int& best = scores[0];", "+    std::size_t best = 0;", "-    return best;", "+    return scores[best];"],
  },
  {
    title: "Use after move", rewrite: "use the new owner", lang: "cpp", file: "owner.cpp",
    code: `#include <memory>
#include <utility>

int main() {
    auto p = std::make_unique<int>(7);
    auto q = std::move(p);
    return *p;             // p is null now
}`,
    bad: [[7, "*p"]],
    plain: NO_WARN,
    safe: "error: 'p' is used after it was moved from; assign it a new value first",
    diff: ["-    return *p;", "+    return *q;"],
  },
  {
    title: "View of a string that is gone", rewrite: "return the owning std::string", lang: "cpp", file: "label.cpp",
    code: `#include <string>
#include <string_view>

std::string_view label(int id) {
    std::string s = "item " + std::to_string(id);
    std::string_view v = s;
    return v;              // s is freed on return
}`,
    bad: [[7, "v"]],
    plain: NO_WARN,
    safe: "error: stack memory associated with local variable 's' is returned",
    diff: ["-std::string_view label(int id) {", "+std::string label(int id) {", "-    std::string_view v = s;", "-    return v;", "+    return s;"],
  },
  {
    title: "Growing a vector while looping over it", rewrite: "an index loop", lang: "cpp", file: "twice.cpp",
    code: `#include <vector>

void twice(std::vector<int>& v) {
    for (int x : v)
        v.push_back(x);    // invalidates the loop's iterator
}`,
    bad: [[5, "v.push_back(x)"]],
    plain: NO_WARN,
    safe: "error: the range-for loop's iterator points into 'v', which a later call may move or free before the range-for loop's iterator is used",
    diff: ["-    for (int x : v)", "-        v.push_back(x);", "+    for (std::size_t i = 0, n = v.size(); i < n; i++) {", "+        int x = v[i];", "+        v.push_back(x);", "+    }"],
  },
  {
    title: "Pointer and length", rewrite: "std::span", lang: "cpp", file: "sum.cpp",
    code: `int sum(const int *a, int n) {
    int s = 0;
    for (int i = 0; i < n; i++)
        s += a[i];         // nothing checks n
    return s;
}`,
    bad: [[4, "a[i]"]],
    plain: NO_WARN,
    safe: "error: indexing a C array or raw pointer is not allowed in Safe C++; use std::array, std::vector or std::span, whose operator[] is checked",
    diff: ["+#include <span>", "-int sum(const int *a, int n) {", "+int sum(std::span<const int> a) {", "-    for (int i = 0; i < n; i++)", "-        s += a[i];", "+    for (int x : a)", "+        s += x;"],
  },
  {
    title: "Use after free in C", rewrite: "read before free", lang: "c", file: "score.c",
    code: `#include <stdlib.h>

int main(void) {
    int *score = malloc(sizeof(int));
    if (!score) return 1;
    *score = 42;
    free(score);
    return *score;
}`,
    bad: [[8, "*score"]],
    plain: NO_WARN,
    safe: "error: 'score' is read after it was freed on line 7",
    diff: ["+    int result = *score;", "     free(score);", "-    return *score;", "+    return result;"],
  },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// The playground's share link: #lang=<c|cpp>&code=<base64url of the UTF-8 source>.
const share = (e: Example) => `/playground/#lang=${e.lang}&code=${Buffer.from(e.code, "utf8").toString("base64url")}`;

function codeLines(e: Example): string {
  return e.code.split("\n").map((line, i) => {
    const cut = line.indexOf("//");
    let body = cut < 0 ? line : line.slice(0, cut);
    const comment = cut < 0 ? "" : line.slice(cut);
    let html = esc(body);
    // Underline the last occurrence on the line, so "best" in "return best;" is the use, not a keyword.
    for (const [ln, text] of e.bad) {
      if (ln !== i + 1) continue;
      const at = body.lastIndexOf(text);
      if (at < 0) throw new Error(`examples.ts: "${text}" not on line ${ln} of ${e.file}`);
      html = esc(body.slice(0, at)) + `<span class="sq">${esc(text)}</span>` + esc(body.slice(at + text.length));
    }
    if (comment) html += `<span class="cm">${esc(comment)}</span>`;
    return `<span class="ln">${i + 1}</span>${html}`;
  }).join("\n");
}

export const EXAMPLES_CSS = `
.ex{margin:30px 0 10px;background:var(--navy);border-radius:14px;color:#e6edf3;overflow:hidden}
.ex .hd{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid #1f3550;font-size:14.5px}
.ex .hd b{color:#fff;font-size:15.5px}
.ex .dots{display:flex;gap:6px;margin-left:auto}
.ex .dots button{width:28px;height:28px;border-radius:50%;border:0;background:#1a3554;color:#c9d6e4;font:600 13px -apple-system,Helvetica,sans-serif;cursor:pointer}
.ex .dots button[aria-pressed=true]{background:var(--lock);color:var(--navy)}
.ex .nx{border:0;background:#fff;color:var(--navy);font-weight:650;border-radius:8px;padding:6px 12px;cursor:pointer}
.ex .nx:hover{background:var(--lock)}
.ex .file{color:#8b9bb0;font:13px ui-monospace,Menlo,monospace}
.ex pre{margin:0;border-radius:0;background:#0d1b2b;font-size:14px;padding:14px 18px}
.ex .ln{display:inline-block;width:2.2em;color:#4a5d73;user-select:none}
.ex .cm{color:#8b9bb0}
.ex .sq{text-decoration:underline wavy #ff5d5d;text-decoration-thickness:1.5px;text-underline-offset:4px}
.ex .out{padding:12px 18px 14px;font:13.5px/1.55 ui-monospace,Menlo,monospace}
.ex .out div{display:flex;gap:10px;align-items:baseline}
.ex .out div+div{margin-top:6px}
.ex .tag{flex:none;font:700 11.5px -apple-system,Helvetica,sans-serif;letter-spacing:.05em;padding:2px 8px;border-radius:5px;min-width:68px;text-align:center}
.ex .miss .tag{background:#ff5d5d;color:#2b0000}.ex .miss{color:#c9d6e4}
.ex .hit .tag{background:#3fb950;color:#03250c}.ex .hit{color:#ff9b9b}
.ex .fix{margin:0 18px 12px;border:1px solid #1f3550;border-radius:10px;overflow:hidden}
.ex .fix .lbl{padding:7px 12px;font-size:13.5px;color:#c9d6e4;background:#13263b}
.ex .fix .lbl b{color:#fff}
.ex .fix pre{background:#0d1b2b;padding:8px 0;font-size:13.5px}
.ex .fix pre span{display:block;padding:0 12px}
.ex .fix .del{background:rgba(255,93,93,.16);color:#ffb3b3}
.ex .fix .add{background:rgba(63,185,80,.18);color:#a7f3b5}
.ex .fix .ctx{color:#8b9bb0}
.ex .ok{padding:0 18px 12px;font:13.5px ui-monospace,Menlo,monospace;color:#a7f3b5}
.ex .ft{display:flex;justify-content:space-between;align-items:center;padding:0 18px 14px;font-size:14px}
.ex .ft a{color:var(--lock)}
/* All slides share one grid cell, so the viewer is as tall as the tallest and the page does not jump. */
.ex .slides{display:grid;grid-template-columns:minmax(0,1fr)}
.ex .slide,.ex .out span{min-width:0}
.ex .out span{overflow-wrap:anywhere}
.ex pre{overflow-x:auto}
.ex .slide{grid-area:1/1;display:flex;flex-direction:column}
.ex .slide .ft{margin-top:auto}
.ex .slide[hidden]{display:flex;visibility:hidden}
`;

export function examplesHtml(): string {
  const slides = EXAMPLES.map((e, i) => {
    const tool = e.lang === "c" ? "safecc" : "safec++";
    const plainTool = e.lang === "c" ? "clang -Wall -Wextra" : "clang++ -Wall -Wextra";
    const subset = e.lang === "c" ? "ISO C" : "ISO C++";
    const diff = e.diff.map((d) => {
      const cls = d[0] === "-" ? "del" : d[0] === "+" ? "add" : "ctx";
      return `<span class="${cls}">${esc(d[0] === " " ? " " + d.slice(1) : d[0] + " " + d.slice(1))}</span>`;
    }).join("");
    return `<div class="slide"${i ? " hidden" : ""}>
<pre><code>${codeLines(e)}</code></pre>
<div class="out"><div class="miss"><span class="tag">MISSED</span><span>${plainTool}: ${esc(e.plain)}</span></div>
<div class="hit"><span class="tag">CAUGHT</span><span>${tool}: ${esc(e.safe)}</span></div></div>
<div class="fix"><div class="lbl"><b>The fix:</b> ${esc(e.rewrite)}, still plain ${subset}</div><pre>${diff}</pre></div>
<div class="ok">✓ ${tool}: compiles</div>
<div class="ft"><span class="file">${esc(e.file)}</span><a href="${esc(share(e))}">Open in the playground &rarr;</a></div></div>`;
  }).join("\n");
  const titles = JSON.stringify(EXAMPLES.map((e) => e.title));
  const dots = EXAMPLES.map((_, i) => `<button type="button" aria-label="Example ${i + 1}" aria-pressed="${i === 0}">${i + 1}</button>`).join("");
  return `<section class="ex" aria-label="Examples">
<div class="hd"><b id="ex-title">${esc(EXAMPLES[0]!.title)}</b><span class="dots">${dots}</span><button type="button" class="nx">Next &rarr;</button></div>
<div class="slides">${slides}</div>
</section>
<script>(()=>{const ex=document.currentScript.previousElementSibling,s=ex.querySelectorAll(".slide"),d=ex.querySelectorAll(".dots button"),t=${titles};let i=0;
const go=n=>{i=(n+s.length)%s.length;s.forEach((e,k)=>e.hidden=k!==i);d.forEach((b,k)=>b.setAttribute("aria-pressed",k===i));ex.querySelector("#ex-title").textContent=t[i]};
d.forEach((b,k)=>b.onclick=()=>go(k));ex.querySelector(".nx").onclick=()=>go(i+1)})()</script>`;
}
