// Builds the Safe C website into _site/.
//
// Usage:
//   bun build.ts <safe-c checkout> <playground dir> [--wasm <dir>] [--out <dir>]
//   bun build.ts --fetch-wasm <dir>
//
// <safe-c checkout>  a checkout of github.com/safe-c-project/safe-c (main); README.md and
//                    safe-c-docs/*.md become /docs/.
// <playground dir>   playground/safe-c from the safe-c-playground branch; becomes /play/.
// --wasm <dir>       where clang.js and clang.wasm.gz are. Default: the playground dir if they
//                    are there, else they are downloaded with gh from WASM_REPO's release.
// --fetch-wasm <dir> only download clang.js and clang.wasm.gz into <dir> (used by CI).
//
// Local example:
//   bun build.ts ~/git/llvm-safe-c ../wt-play/playground/safe-c && bun serve.ts _site 8020

import { Marked, type Tokens } from "marked";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, normalize, posix, resolve } from "node:path";

// The GitHub release that holds the playground's compiler. It moves to safe-c-project/safe-c later.
const WASM_REPO = "cs01/llvm-project";
const WASM_RELEASE = "safe-c-playground-latest";
const WASM_FILES = ["clang.js", "clang.wasm.gz"];
const SOURCE_REPO = "https://github.com/safe-c-project/safe-c";
const SOURCE_BRANCH = "main";

// The playground's tests and dev server, and the uncompressed wasm (too big for Pages), stay out.
const PLAYGROUND_EXCLUDE = new Set(["test.mjs", "serve.ts", "clang.wasm"]);

// Docs nav order. A doc not listed here still gets a page, appended alphabetically.
const DOC_ORDER = [
  "overview", "rules", "annotations", "examples", "adoption", "library", "types",
  "protection", "results", "building", "later",
];

const here = import.meta.dir;

function fetchWasm(dir: string) {
  mkdirSync(dir, { recursive: true });
  const args = ["gh", "release", "download", WASM_RELEASE, "-R", WASM_REPO, "--clobber", "-D", dir];
  for (const f of WASM_FILES) args.push("-p", f);
  const r = Bun.spawnSync(args, { stdout: "inherit", stderr: "inherit" });
  if (r.exitCode !== 0) throw new Error(`gh release download failed (${WASM_REPO} ${WASM_RELEASE})`);
}

// ---- C highlighter (same token classes as the playground editor) ----

const KEYWORDS = new Set([
  "alignas", "alignof", "auto", "break", "case", "const", "constexpr", "continue", "default", "do",
  "else", "enum", "extern", "for", "goto", "if", "inline", "register", "restrict", "return", "sizeof",
  "static", "static_assert", "struct", "switch", "typedef", "typeof", "union", "volatile", "while",
  "true", "false", "NULL",
]);
const TYPES = new Set([
  "void", "bool", "_Bool", "char", "short", "int", "long", "float", "double", "signed", "unsigned",
  "size_t", "ssize_t", "ptrdiff_t", "intptr_t", "uintptr_t", "int8_t", "int16_t", "int32_t", "int64_t",
  "uint8_t", "uint16_t", "uint32_t", "uint64_t", "wchar_t", "FILE", "va_list",
]);
const MARKS = new Set([
  "_Owned", "_Nullable", "_Nonnull", "_Take", "_Set", "_Empties", "_View", "_Static", "_Drop", "_Slice",
  "_Trusted", "_Unchecked", "_Tagged_by", "_When", "__unsafe", "_No_bounds_checks", "__counted_by",
  "__counted_by_or_null", "__sized_by", "__sized_by_or_null", "__null_terminated", "__terminated_by",
  "__ended_by", "_Noescape", "_Guarded_by", "_Requires", "_Acquires", "_Releases", "_Capability",
  "RESULT", "TRY", "OK", "ERR", "VEC", "STR",
]);
const TOKEN =
  /(\/\/[^\n]*)|(\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(^[ \t]*#[^\n]*)|(\b\d[\w.']*)|([A-Za-z_]\w*)/gm;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = (s: string) => esc(s).replace(/"/g, "&quot;");
const unesc = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

function highlightC(code: string): string {
  const span = (cls: string, t: string) => `<span class="tok-${cls}">${esc(t)}</span>`;
  let html = "";
  let last = 0;
  TOKEN.lastIndex = 0;
  for (let m; (m = TOKEN.exec(code)) !== null; ) {
    if (m[0] === "") { TOKEN.lastIndex++; continue; }
    html += esc(code.slice(last, m.index));
    const [t, line, block, str, pre, num, word] = m;
    const after = code.slice(m.index + t.length, m.index + t.length + 16);
    if (line || block) html += span("comment", t);
    else if (str) html += span("string", t);
    else if (pre) html += span("preproc", t);
    else if (num) html += span("number", t);
    else if (MARKS.has(word!)) html += span("mark", t);
    else if (KEYWORDS.has(word!)) html += span("keyword", t);
    else if (TYPES.has(word!)) html += span("type", t);
    else if (/^[ \t]*\(/.test(after)) html += span("call", t);
    else html += esc(t);
    last = m.index + t.length;
  }
  return html + esc(code.slice(last));
}

function withLineNumbers(html: string): string {
  return html.split("\n").map((l, i) => `<span class="lines">${i + 1}</span>${l}`).join("\n");
}

// ---- page shell ----

function topbar(current: "home" | "docs" | "play") {
  const cur = (k: string) => (k === current ? ' aria-current="page"' : "");
  return `<header class="topbar"><div class="wrap">
  <a class="brand" href="/"><img src="/img/safe-c.svg" alt="">Safe C</a>
  <nav><a href="/docs/"${cur("docs")}>Docs</a><a href="/play/"${cur("play")}>Playground</a><a href="${SOURCE_REPO}">GitHub</a></nav>
</div></header>`;
}

const FOOTER = `<footer><div class="wrap">
  <a href="/docs/">Docs</a><a href="/play/">Playground</a><a href="${SOURCE_REPO}">GitHub</a>
  <a href="/docs/rules/">Rules</a><a href="/docs/results/">Results</a>
  <span class="license">Apache License v2.0 with LLVM Exceptions</span>
</div></footer>`;

// ---- docs ----

interface Doc { slug: string; src: string; url: string; title: string; md: string }

function siteUrlFor(repoPath: string): string | null {
  if (repoPath === "README.md") return "/docs/";
  const m = /^safe-c-docs\/([\w.-]+)\.md$/.exec(repoPath);
  return m ? `/docs/${m[1]}/` : null;
}

// Repo files the docs link to that the site serves itself, under /src/. GitHub's file pages for this
// repo (an llvm-project fork, over a million commits) often fail with a 503, so links to source
// files must not depend on them.
const SOURCE_FILE = /\.(c|h|sh|ts|txt|lean|toml|ya?ml)$/;
const linkedSources = new Set<string>();

// Rewrites a link found in repo file `fromFile`: doc pages and source files to site paths,
// directories to GitHub.
function rewriteHref(href: string, fromFile: string): string {
  if (/^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(href)) {
    // The old playground URL is this site's playground now.
    if (/^https:\/\/cs01\.github\.io\/llvm-project\/safe-c\/?$/.test(href)) return "/play/";
    return href;
  }
  const [path, hash] = href.split("#", 2) as [string, string | undefined];
  const repoPath = normalize(posix.join(posix.dirname(fromFile), path)).replace(/\/$/, "");
  if (repoPath.startsWith("..")) throw new Error(`${fromFile}: link leaves the repo: ${href}`);
  const site = siteUrlFor(repoPath);
  if (site) return site + (hash ? `#${hash}` : "");
  if (SOURCE_FILE.test(repoPath)) {
    linkedSources.add(repoPath);
    return `/src/${repoPath}/${hash ? `#${hash}` : ""}`;
  }
  // No extension means a directory; GitHub serves those under /tree/.
  const kind = /\.[\w]+$/.test(repoPath) ? "blob" : "tree";
  return `${SOURCE_REPO}/${kind}/${SOURCE_BRANCH}/${repoPath}${hash ? `#${hash}` : ""}`;
}

// Images in the docs: repo files are copied into the site under /src/, at the same path.
const linkedImages = new Set<string>();
function imageHref(href: string, fromFile: string): string {
  if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return href;
  const repoPath = normalize(posix.join(posix.dirname(fromFile), href));
  if (repoPath.startsWith("..")) throw new Error(`${fromFile}: image leaves the repo: ${href}`);
  linkedImages.add(repoPath);
  return `/src/${repoPath}`;
}

function slugify(text: string): string {
  return unesc(text.replace(/<[^>]+>/g, "")).toLowerCase().trim()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
}

// Each page's sections (its h2 headings), listed under it in the sidebar: the
// long pages (overview, rules) are hard to move around in otherwise.
const tocs = new Map<Doc, { id: string; text: string }[]>();

function renderDoc(doc: Doc): string {
  const seen = new Map<string, number>();
  const toc: { id: string; text: string }[] = [];
  tocs.set(doc, toc);
  const marked = new Marked({ gfm: true });
  marked.use({
    walkTokens(token) {
      if (token.type === "link") (token as Tokens.Link).href = rewriteHref((token as Tokens.Link).href, doc.src);
      if (token.type === "image") (token as Tokens.Image).href = imageHref((token as Tokens.Image).href, doc.src);
    },
    renderer: {
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        let id = slugify(inner);
        const n = seen.get(id) ?? 0;
        seen.set(id, n + 1);
        if (n) id += `-${n}`;
        if (depth === 2) toc.push({ id, text: inner.replace(/<[^>]+>/g, "") });
        const anchor = depth > 1 ? `<a class="anchor" href="#${id}" aria-hidden="true">#</a>` : "";
        return `<h${depth} id="${id}">${inner}${anchor}</h${depth}>\n`;
      },
      code({ text, lang }) {
        const l = (lang ?? "").split(/\s/)[0];
        const body = l === "c" || l === "h" ? highlightC(text) : esc(text);
        return `<pre><code${l ? ` class="language-${escAttr(l)}"` : ""}>${body}</code></pre>\n`;
      },
    },
  });
  let html = marked.parse(doc.md, { async: false }) as string;
  // "Back to the README" lines exist for GitHub; the nav replaces them here.
  html = html.replace(/<p><a href="\/docs\/">Back to the README<\/a><\/p>\n?/g, "");
  // Tables of four or more columns scroll sideways on a phone instead of squeezing every cell.
  return html.replace(/<table>([\s\S]*?)<\/table>/g, (_, inner: string) => {
    const cols = (/<tr>([\s\S]*?)<\/tr>/.exec(inner)?.[1]?.match(/<th/g) ?? []).length;
    return `<div class="table-wrap"><table${cols >= 4 ? ' class="wide"' : ""}>${inner}</table></div>`;
  });
}

function docPage(doc: Doc, docs: Doc[], body: string): string {
  const i = docs.indexOf(doc);
  const sections = (tocs.get(doc) ?? []).map((h) => `<li><a href="#${h.id}">${h.text}</a></li>`).join("");
  const nav = docs.map((d) =>
    `<li><a href="${d.url}"${d === doc ? ' aria-current="page"' : ""}>${esc(d.slug === "" ? "Home" : d.title)}</a>` +
    (d === doc && sections ? `<ul class="toc">${sections}</ul>` : "") + `</li>`).join("\n");
  const prev = docs[i - 1], next = docs[i + 1];
  const pager = `<nav class="pager">${prev ? `<a class="prev" href="${prev.url}"><span>Previous</span>${esc(prev.slug === "" ? "Home" : prev.title)}</a>` : ""}${next ? `<a class="next" href="${next.url}"><span>Next</span>${esc(next.title)}</a>` : ""}</nav>`;
  const title = doc.slug === "" ? "Safe C" : `${doc.title} - Safe C`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/img/favicon-64.png" type="image/png" sizes="64x64">
<link rel="stylesheet" href="/style.css">
</head>
<body>
${topbar("docs")}
<div class="wrap docs">
<aside class="docs-nav"><details open><summary>Pages</summary><h2>Docs</h2><ul>
${nav}
</ul></details></aside>
<script>if (matchMedia("(max-width: 820px)").matches) document.querySelector(".docs-nav details").open = false;</script>
<article class="doc">
${body}
${pager}
<p class="more"><a href="${SOURCE_REPO}/blob/${SOURCE_BRANCH}/${doc.src}">View the source of this page on GitHub</a></p>
</article>
</div>
${FOOTER}
</body>
</html>
`;
}

function loadDocs(repo: string): Doc[] {
  const titleOf = (md: string, fallback: string) => /^#\s+(.+)$/m.exec(md)?.[1]?.replace(/`/g, "").trim() ?? fallback;
  const readme = readFileSync(join(repo, "README.md"), "utf8");
  const docs: Doc[] = [{ slug: "", src: "README.md", url: "/docs/", title: titleOf(readme, "Safe C"), md: readme }];
  const names = readdirSync(join(repo, "safe-c-docs")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3));
  const rank = (n: string) => (DOC_ORDER.includes(n) ? DOC_ORDER.indexOf(n) : DOC_ORDER.length);
  names.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  for (const n of names) {
    const md = readFileSync(join(repo, "safe-c-docs", `${n}.md`), "utf8");
    docs.push({ slug: n, src: `safe-c-docs/${n}.md`, url: `/docs/${n}/`, title: titleOf(md, n), md });
  }
  return docs;
}

// A source file as a page: highlighted when it is C, line numbers, and links to the raw file and
// its directory on GitHub (directory pages there load; file pages often do not).
function sourcePage(repoPath: string, text: string): string {
  const isC = /\.[ch]$/.test(repoPath);
  const code = withLineNumbers(isC ? highlightC(text) : esc(text)).replace(/^<span class="lines">(\d+)<\/span>/gm,
    '<span class="lines" id="L$1">$1</span>');
  const dir = posix.dirname(repoPath);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(repoPath)} - Safe C</title>
<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/img/favicon-64.png" type="image/png" sizes="64x64">
<link rel="stylesheet" href="/style.css">
</head>
<body>
${topbar("docs")}
<div class="wrap">
<article class="doc source">
<h1><code>${esc(repoPath)}</code></h1>
<p class="more"><a href="https://raw.githubusercontent.com/safe-c-project/safe-c/${SOURCE_BRANCH}/${repoPath}">Raw file</a> · <a href="${SOURCE_REPO}/tree/${SOURCE_BRANCH}/${dir === "." ? "" : dir}">Directory on GitHub</a></p>
<pre><code class="language-c">${code}</code></pre>
</article>
</div>
${FOOTER}
</body>
</html>
`;
}

// ---- playground ----

function buildPlayground(playDir: string, wasmDir: string, out: string) {
  mkdirSync(out, { recursive: true });
  for (const f of readdirSync(playDir)) {
    if (PLAYGROUND_EXCLUDE.has(f) || WASM_FILES.includes(f)) continue;
    cpSync(join(playDir, f), join(out, f), { recursive: true });
  }
  for (const f of WASM_FILES) {
    if (!existsSync(join(wasmDir, f))) throw new Error(`missing ${f} in ${wasmDir}`);
    cpSync(join(wasmDir, f), join(out, f));
  }
  // Fit the page into the site: favicon, header link to the site root, new source and install URLs.
  let html = readFileSync(join(playDir, "index.html"), "utf8");
  const replace = (from: RegExp, to: string, what: string) => {
    if (!from.test(html)) throw new Error(`playground index.html: could not find ${what}`);
    html = html.replace(from, to);
  };
  replace(/<title>/, `<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">\n<link rel="icon" href="/img/favicon-64.png" type="image/png" sizes="64x64">\n<title>`, "<title>");
  replace(/<h1>([^<]*)<\/h1>/,
    `<h1><a href="/" style="color:inherit;text-decoration:none;display:inline-flex;align-items:center;gap:8px"><img src="/img/safe-c.svg" alt="" width="28" height="28">$1</a></h1>`, "the <h1>");
  html = html.replace(/https:\/\/github\.com\/cs01\/llvm-project\/tree\/safe-c/g, SOURCE_REPO);
  html = html.replace(/https:\/\/raw\.githubusercontent\.com\/cs01\/llvm-project\/safe-c\//g,
    `https://raw.githubusercontent.com/safe-c-project/safe-c/${SOURCE_BRANCH}/`);
  writeFileSync(join(out, "index.html"), html);
}

// ---- main ----

function main(argv: string[]) {
  const opt = (name: string) => {
    const i = argv.indexOf(name);
    if (i < 0) return undefined;
    const v = argv[i + 1];
    if (!v) throw new Error(`${name} needs a value`);
    argv.splice(i, 2);
    return v;
  };
  const fetchOnly = opt("--fetch-wasm");
  if (fetchOnly) return fetchWasm(fetchOnly);
  let wasmDir = opt("--wasm");
  const out = resolve(opt("--out") ?? join(here, "_site"));
  const [repo, playDir] = argv.map((p) => resolve(p));
  if (!repo || !playDir) {
    console.error("usage: bun build.ts <safe-c checkout> <playground dir> [--wasm <dir>] [--out <dir>]");
    process.exit(2);
  }
  if (!wasmDir) {
    wasmDir = WASM_FILES.every((f) => existsSync(join(playDir, f))) ? playDir : join(here, ".cache", "wasm");
    if (!WASM_FILES.every((f) => existsSync(join(wasmDir!, f)))) fetchWasm(wasmDir);
  }

  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(join(here, "src", "img"), join(out, "img"), { recursive: true });
  cpSync(join(here, "src", "style.css"), join(out, "style.css"));
  writeFileSync(join(out, ".nojekyll"), "");


  const docs = loadDocs(repo);
  // The front page is the README, so the two never disagree.
  writeFileSync(join(out, "index.html"), docPage(docs[0], docs, renderDoc(docs[0])));
  for (const doc of docs) {
    const dir = join(out, "docs", doc.slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.html"), docPage(doc, docs, renderDoc(doc)));
  }

  for (const p of linkedImages) {
    const file = join(repo, p);
    if (!existsSync(file)) throw new Error(`docs show ${p}, which is not in ${repo}`);
    mkdirSync(join(out, "src", posix.dirname(p)), { recursive: true });
    cpSync(file, join(out, "src", p));
  }
  for (const p of [...linkedSources].sort()) {
    const file = join(repo, p);
    if (!existsSync(file)) throw new Error(`docs link to ${p}, which is not in ${repo}`);
    const dir = join(out, "src", p);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.html"), sourcePage(p, readFileSync(file, "utf8")));
  }

  buildPlayground(playDir, wasmDir, join(out, "play"));
  // The current safe-c-std headers: the playground writes them over the copies built into its wasm,
  // so a header change shows up without a multi-hour wasm rebuild.
  const std = readdirSync(join(repo, "safe-c-std")).filter((f) => f.endsWith(".h")).sort();
  mkdirSync(join(out, "play", "safe-c-std"), { recursive: true });
  for (const h of std) cpSync(join(repo, "safe-c-std", h), join(out, "play", "safe-c-std", h));
  writeFileSync(join(out, "play", "safe-c-std", "index.json"), JSON.stringify(std));

  let pages = 0;
  const walk = (d: string): void => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f.endsWith(".html")) pages++;
    }
  };
  walk(out);
  console.log(`built ${out}: ${pages} pages (${docs.length} docs, ${linkedSources.size} source files)`);
}

main(process.argv.slice(2));
