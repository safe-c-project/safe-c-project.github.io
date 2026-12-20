// Builds the blog into <out>/blog/: one page per src/blog/<slug>.md, plus an index, newest first.
// A post starts with a front matter block:
//   ---
//   title: ...
//   date: YYYY-MM-DD
//   summary: one sentence for the index
//   ---
// Markdown is rendered with Bun.markdown (no dependencies).
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Post = { slug: string; title: string; date: string; summary: string; html: string };

const SOURCE_REPO = "https://github.com/safe-c-project/safe-c";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function parse(slug: string, text: string): Post {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) throw new Error(`blog/${slug}.md: missing front matter`);
  const meta: Record<string, string> = {};
  for (const line of m[1]!.split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  for (const k of ["title", "date", "summary"])
    if (!meta[k]) throw new Error(`blog/${slug}.md: front matter needs ${k}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date!)) throw new Error(`blog/${slug}.md: date must be YYYY-MM-DD`);
  return { slug, title: meta.title!, date: meta.date!, summary: meta.summary!, html: Bun.markdown.html(text.slice(m[0].length)) };
}

const CSS = `
body{margin:0;background:#fff;color:#1f2328;font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif}
main{max-width:760px;margin:0 auto;padding:32px 20px 80px}
header{display:flex;align-items:center;gap:10px;font-size:15px;margin-bottom:40px}
header a{color:#1f2328;text-decoration:none;font-weight:600}
header nav{margin-left:auto;display:flex;gap:18px}
header nav a{font-weight:400;color:#59636e}
h1{font-size:32px;line-height:1.25;margin:0 0 8px}
h2{font-size:22px;margin:40px 0 12px}
.date{color:#59636e;font-size:14px;margin-bottom:32px}
a{color:#0969da}
code{font:13.5px ui-monospace,SFMono-Regular,Menlo,monospace;background:#f6f8fa;padding:2px 5px;border-radius:5px}
pre{background:#f6f8fa;padding:14px 16px;border-radius:8px;overflow-x:auto}
pre code{background:none;padding:0;font-size:13px;line-height:1.5}
blockquote{margin:16px 0;padding:0 16px;color:#59636e;border-left:3px solid #d1d9e0}
table{border-collapse:collapse;margin:16px 0;font-size:15px}
th,td{border:1px solid #d1d9e0;padding:6px 12px;text-align:left;vertical-align:top}
th{background:#f6f8fa}
img{max-width:100%}
.post{border-top:1px solid #d1d9e0;padding:18px 0}
.post a{font-size:19px;font-weight:600;text-decoration:none}
.post p{margin:4px 0 0;color:#59636e}
`;

const page = (title: string, body: string) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/img/favicon-64.png" type="image/png" sizes="64x64">
<title>${esc(title)}</title>
<style>${CSS}</style>
</head><body><main>
<header><img src="/img/safe-c.svg" alt="" width="24" height="24"><a href="/blog/">Safe C blog</a>
<nav><a href="/">Playground</a><a href="https://discord.gg/4ncnTQExnV">Discord</a><a href="${SOURCE_REPO}">GitHub</a></nav></header>
${body}
</main></body></html>
`;

const longDate = (d: string) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

export function buildBlog(srcDir: string, out: string): number {
  const posts = readdirSync(srcDir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => parse(f.slice(0, -3), readFileSync(join(srcDir, f), "utf8")))
    .sort((a, b) => b.date.localeCompare(a.date));
  for (const p of posts) {
    mkdirSync(join(out, "blog", p.slug), { recursive: true });
    writeFileSync(join(out, "blog", p.slug, "index.html"),
      page(p.title, `<article><h1>${esc(p.title)}</h1><div class="date">${longDate(p.date)}</div>\n${p.html}</article>`));
  }
  const list = posts.map((p) =>
    `<div class="post"><a href="/blog/${p.slug}/">${esc(p.title)}</a><p>${longDate(p.date)}: ${esc(p.summary)}</p></div>`).join("\n");
  mkdirSync(join(out, "blog"), { recursive: true });
  writeFileSync(join(out, "blog", "index.html"), page("Safe C blog", `<h1>Blog</h1>\n${list}`));
  return posts.length;
}
