// Builds the Safe C website into _site/: the landing page at / (landing.ts), the docs at /docs/ (docs.ts)
// and the playground (C and C++) at /playground/. Old playground addresses (/ with a share link, /play/)
// forward there; old /docs/<name> and /src/ links without a page here go to GitHub through 404.html.
// The blog is at /blog/ (src/blog).
//
// Usage:
//   bun build.ts <safe-c checkout> <playground dir> [--wasm <dir>] [--out <dir>]
//   bun build.ts --fetch-wasm <dir>
//
// <safe-c checkout>  a checkout of github.com/safe-c-project/safe-c (main); only its safe-c-std
//                    headers are used.
// <playground dir>   playground/safe-c from the safe-c-playground branch; becomes /playground/.
// --wasm <dir>       where clang.js and clang.wasm.gz are. Default: the playground dir if they
//                    are there, else they are downloaded with gh from WASM_REPO's release.
// --fetch-wasm <dir> only download clang.js and clang.wasm.gz into <dir> (used by CI).
//
// Local example:
//   bun build.ts ~/git/llvm-safe-c ../wt-play/playground/safe-c && bun serve.ts _site 8020

import { buildDocs } from "./docs";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { buildBlog } from "./blog";

const WASM_REPO = "safe-c-project/safe-c";
const WASM_RELEASE = "safe-c-playground-latest";
const WASM_FILES = ["clang.js", "clang.wasm.gz"];
const SOURCE_REPO = "https://github.com/safe-c-project/safe-c";

// The playground's tests and dev server, and the uncompressed wasm (too big for Pages), stay out.
const PLAYGROUND_EXCLUDE = new Set(["test.mjs", "serve.ts", "clang.wasm"]);

const here = import.meta.dir;

function fetchWasm(dir: string) {
  mkdirSync(dir, { recursive: true });
  const args = ["gh", "release", "download", WASM_RELEASE, "-R", WASM_REPO, "--clobber", "-D", dir];
  for (const f of WASM_FILES) args.push("-p", f);
  const r = Bun.spawnSync(args, { stdout: "inherit", stderr: "inherit" });
  if (r.exitCode !== 0) throw new Error(`gh release download failed (${WASM_REPO} ${WASM_RELEASE})`);
}

function buildPlayground(playDir: string, wasmDir: string, out: string) {
  for (const f of readdirSync(playDir)) {
    if (PLAYGROUND_EXCLUDE.has(f) || WASM_FILES.includes(f)) continue;
    cpSync(join(playDir, f), join(out, f), { recursive: true });
  }
  for (const f of WASM_FILES) {
    if (!existsSync(join(wasmDir, f))) throw new Error(`missing ${f} in ${wasmDir}`);
    cpSync(join(wasmDir, f), join(out, f));
  }
  // Fit the page into the site: favicon and logo.
  let html = readFileSync(join(playDir, "index.html"), "utf8");
  const replace = (from: RegExp, to: string, what: string) => {
    if (!from.test(html)) throw new Error(`playground index.html: could not find ${what}`);
    html = html.replace(from, to);
  };
  replace(/<title>/, `<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">\n<link rel="icon" href="/img/favicon-64.png" type="image/png" sizes="64x64">\n<title>`, "<title>");
  replace(/<h1>([^<]*)<\/h1>/,
    `<h1 style="display:flex;align-items:center;gap:8px"><img src="/img/safe-c.svg" alt="" width="28" height="28">$1</h1>`, "the <h1>");
  replace(/<a class="home" href="https:\/\/github\.com\/safe-c-project\/safe-c"/,
    `<a href="/" style="margin-left:auto;margin-right:14px;color:inherit;font-weight:600;text-decoration:none">Home</a><a href="/docs/" style="margin-right:14px;color:inherit;font-weight:600;text-decoration:none">Docs</a><a class="home" style="margin-left:0" href="https://github.com/safe-c-project/safe-c"`, "the GitHub link");
  writeFileSync(join(out, "index.html"), html);
}

const redirectPage = (script: string) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Safe C</title>
<script>${script}</script>
</head><body><p>This page moved: <a href="/playground/">the playground</a>, <a href="/docs/">the docs</a>.</p></body></html>
`;

// /play/ was the playground's address and its share links are /play/#lang=..&code=..: keep the hash.
const PLAY_REDIRECT = redirectPage(`location.replace('/playground/' + location.search + location.hash);`);

// /docs/exclusivity/ was the memory safety page's address, linked from posts: keep the #anchor.
const EXCLUSIVITY_REDIRECT = redirectPage(`location.replace('/docs/memory-safety/' + location.hash);`);

// /docs/overview/ was split between other pages.
// The C++ rules page was split up: its sections are in the libraries and details pages.
const CXX_RULES_REDIRECT = redirectPage(`var h = location.hash;
location.replace((!h ? '/docs/errors/' : /^#(your-own|support-headers|files-|locales)/.test(h) ? '/docs/libraries-cxx/' : '/docs/safe-cxx-details/') + h);`);
const LIBRARY_REDIRECT = redirectPage(`location.replace('/docs/errors-c/#refused-c-functions');`);
const OVERVIEW_REDIRECT = redirectPage(`location.replace('/docs/examples/');`);

// GitHub Pages serves this for any missing path. The old docs site had /docs/ (the README),
// /docs/<name>/ (safe-c-docs/<name>.md) and /src/<repo path>/ (a source file): send each to GitHub.
const NOT_FOUND = redirectPage(`
const repo = ${JSON.stringify(SOURCE_REPO)} + '/blob/main/';
const p = location.pathname.replace(/\\/+$/, '');
let to = '/';
if (p === '/docs') to = ${JSON.stringify(SOURCE_REPO)};
else if (p.startsWith('/docs/')) to = repo + 'safe-c-docs/' + p.slice(6) + '.md';
else if (p.startsWith('/src/')) to = repo + p.slice(5);
else if (p === '/play' || p.startsWith('/play/')) to = '/playground/';
location.replace(to + location.hash);
`);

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
  writeFileSync(join(out, ".nojekyll"), "");

  const play = join(out, "playground");
  mkdirSync(play, { recursive: true });
  buildPlayground(playDir, wasmDir, play);
  mkdirSync(join(out, "play"), { recursive: true });
  writeFileSync(join(out, "play", "index.html"), PLAY_REDIRECT);
  writeFileSync(join(out, "404.html"), NOT_FOUND);
  const posts = buildBlog(join(here, "src", "blog"), out);

  // The current safe-c-std headers: the playground writes them over the copies built into its wasm,
  // so a header change shows up without a multi-hour wasm rebuild.
  const std = readdirSync(join(repo, "safe-c-std")).filter((f) => f.endsWith(".h")).sort();
  mkdirSync(join(play, "safe-c-std"), { recursive: true });
  for (const h of std) cpSync(join(repo, "safe-c-std", h), join(play, "safe-c-std", h));
  writeFileSync(join(play, "safe-c-std", "index.json"), JSON.stringify(std));

  const docs = buildDocs(repo, out);
  mkdirSync(join(out, "docs", "exclusivity"), { recursive: true });
  writeFileSync(join(out, "docs", "exclusivity", "index.html"), EXCLUSIVITY_REDIRECT);
  mkdirSync(join(out, "docs", "overview"), { recursive: true });
  writeFileSync(join(out, "docs", "overview", "index.html"), OVERVIEW_REDIRECT);
  // The "Instead of this, write this" pages were folded into the error pages.
  for (const [from, to] of [["write-c", "errors-c"], ["write-cxx", "errors"]] as const) {
    mkdirSync(join(out, "docs", from), { recursive: true });
    writeFileSync(join(out, "docs", from, "index.html"), redirectPage(`location.replace('/docs/${to}/' + location.hash);`));
  }
  mkdirSync(join(out, "docs", "library"), { recursive: true });
  writeFileSync(join(out, "docs", "library", "index.html"), LIBRARY_REDIRECT);
  mkdirSync(join(out, "docs", "safe-cxx-rules"), { recursive: true });
  writeFileSync(join(out, "docs", "safe-cxx-rules", "index.html"), CXX_RULES_REDIRECT);
  console.log(`built ${out}: playground, ${docs} docs pages, ${posts} blog posts, ${std.length} safe-c-std headers`);
}

main(process.argv.slice(2));
