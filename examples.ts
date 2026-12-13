// The example viewer on the docs home: five classic memory bugs, what plain clang says and what
// safecc / safec++ says. The messages were copied from real compiler runs (clang -Wall -Wextra
// -fsyntax-only, then -fsafe-c / -fsafe-cxx); rerun them when an error's wording changes.
type Example = { title: string; lang: "c" | "cpp"; file: string; code: string; plain: string; safe: string };

export const EXAMPLES: Example[] = [
  {
    title: "Reference kept across push_back", lang: "cpp", file: "scores.cpp",
    code: `#include <vector>

int main() {
    std::vector<int> scores = {1, 2, 3};
    int& best = scores[0];
    scores.push_back(4);   // may move the elements
    return best;
}`,
    plain: "clang++ -Wall -Wextra: compiles, no warnings",
    safe: "error: 'best' points into 'scores', which a later call may move or free before 'best' is used",
  },
  {
    title: "Use after move", lang: "cpp", file: "owner.cpp",
    code: `#include <memory>
#include <utility>

int main() {
    auto p = std::make_unique<int>(7);
    auto q = std::move(p);
    return *p;             // p is null now
}`,
    plain: "clang++ -Wall -Wextra: compiles, no warnings",
    safe: "error: 'p' is used after it was moved from; assign it a new value first",
  },
  {
    title: "View of a string that is gone", lang: "cpp", file: "label.cpp",
    code: `#include <string>
#include <string_view>

std::string_view label(int id) {
    std::string s = "item " + std::to_string(id);
    std::string_view v = s;
    return v;              // s is freed on return
}`,
    plain: "clang++ -Wall -Wextra: compiles, no warnings",
    safe: "error: stack memory associated with local variable 's' is returned",
  },
  {
    title: "Growing a vector while looping over it", lang: "cpp", file: "twice.cpp",
    code: `#include <vector>

void twice(std::vector<int>& v) {
    for (int x : v)
        v.push_back(x);    // invalidates the loop's iterator
}`,
    plain: "clang++ -Wall -Wextra: compiles, no warnings",
    safe: "error: the range-for loop's iterator points into 'v', which a later call may move or free before the range-for loop's iterator is used",
  },
  {
    title: "Use after free in C", lang: "c", file: "score.c",
    code: `#include <stdlib.h>

int main(void) {
    int *score = malloc(sizeof(int));
    if (!score) return 1;
    *score = 42;
    free(score);
    return *score;
}`,
    plain: "clang -Wall -Wextra: compiles, no warnings",
    safe: "error: 'score' is read after it was freed on line 7",
  },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// The playground's share link: #lang=<c|cpp>&code=<base64url of the UTF-8 source>.
const share = (e: Example) => `/#lang=${e.lang}&code=${Buffer.from(e.code, "utf8").toString("base64url")}`;
const code = (s: string) => esc(s).replace(/(\/\/[^\n]*)/g, '<span class="cm">$1</span>');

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
.ex .cm{color:#8b9bb0}
.ex .out{padding:12px 18px 14px;font:13.5px/1.55 ui-monospace,Menlo,monospace}
.ex .out div{display:flex;gap:10px;align-items:baseline}
.ex .out div+div{margin-top:6px}
.ex .tag{flex:none;font:700 11.5px -apple-system,Helvetica,sans-serif;letter-spacing:.05em;padding:2px 8px;border-radius:5px}
.ex .miss .tag{background:#ff5d5d;color:#2b0000}.ex .miss{color:#c9d6e4}
.ex .hit .tag{background:#3fb950;color:#03250c}.ex .hit{color:#ff9b9b}
.ex .ft{display:flex;justify-content:space-between;align-items:center;padding:0 18px 14px;font-size:14px}
.ex .ft a{color:var(--lock)}
.ex [hidden]{display:none}
`;

export function examplesHtml(): string {
  const slides = EXAMPLES.map((e, i) => {
    const tool = e.lang === "c" ? "safecc" : "safec++";
    return `<div class="slide"${i ? " hidden" : ""}>
<pre><code>${code(e.code)}</code></pre>
<div class="out"><div class="miss"><span class="tag">MISSED</span><span>${esc(e.plain)}</span></div>
<div class="hit"><span class="tag">CAUGHT</span><span>${tool}: ${esc(e.safe)}</span></div></div>
<div class="ft"><span class="file">${esc(e.file)}</span><a href="${esc(share(e))}">Open in the playground &rarr;</a></div></div>`;
  }).join("\n");
  const titles = JSON.stringify(EXAMPLES.map((e) => e.title));
  const dots = EXAMPLES.map((_, i) => `<button type="button" aria-label="Example ${i + 1}" aria-pressed="${i === 0}">${i + 1}</button>`).join("");
  return `<section class="ex" aria-label="Examples">
<div class="hd"><b id="ex-title">${esc(EXAMPLES[0]!.title)}</b><span class="dots">${dots}</span><button type="button" class="nx">Next &rarr;</button></div>
${slides}
</section>
<script>(()=>{const ex=document.currentScript.previousElementSibling,s=ex.querySelectorAll(".slide"),d=ex.querySelectorAll(".dots button"),t=${titles};let i=0;
const go=n=>{i=(n+s.length)%s.length;s.forEach((e,k)=>e.hidden=k!==i);d.forEach((b,k)=>b.setAttribute("aria-pressed",k===i));ex.querySelector("#ex-title").textContent=t[i]};
d.forEach((b,k)=>b.onclick=()=>go(k));ex.querySelector(".nx").onclick=()=>go(i+1)})()</script>`;
}
