// Checks that every internal link (href/src starting with "/" or relative) in the built site
// points to a file or directory index that exists, and that #anchors exist on the target page.
// Usage: bun check-links.ts [dir]. Exits 1 on any broken link.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, posix, relative, resolve } from "node:path";

const root = resolve(process.argv[2] ?? "_site");
const pages: string[] = [];
const walk = (d: string): void => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".html")) pages.push(p);
  }
};
walk(root);

const idsCache = new Map<string, Set<string>>();
const idsOf = (file: string) => {
  let ids = idsCache.get(file);
  if (!ids) {
    ids = new Set([...readFileSync(file, "utf8").matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!));
    idsCache.set(file, ids);
  }
  return ids;
};
const target = (urlPath: string): string | null => {
  const p = join(root, urlPath);
  if (existsSync(p) && statSync(p).isFile()) return p;
  const idx = join(p, "index.html");
  return existsSync(idx) ? idx : null;
};

let checked = 0;
const broken: string[] = [];
for (const page of pages) {
  const html = readFileSync(page, "utf8");
  const pageUrl = "/" + relative(root, page).replace(/index\.html$/, "");
  for (const m of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
    const raw = m[1]!.replace(/&amp;/g, "&");
    if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) continue;
    // Strings inside the playground's scripts are not links; only markup is checked.
    checked++;
    const [path, hash] = raw.split("#", 2) as [string, string | undefined];
    const abs = path === "" ? pageUrl : path.startsWith("/") ? path : posix.join(posix.dirname(pageUrl + "x"), path);
    const file = target(abs);
    if (!file) { broken.push(`${relative(root, page)}: ${raw} (no such page)`); continue; }
    // A fragment with key=value pairs is page state (the playground share link), not an anchor.
    if (hash && !hash.includes("=") && file.endsWith(".html") && !idsOf(file).has(decodeURIComponent(hash)))
      broken.push(`${relative(root, page)}: ${raw} (no #${hash})`);
  }
}
console.log(`${pages.length} pages, ${checked} internal links checked, ${broken.length} broken`);
for (const b of broken) console.log("  " + b);
process.exit(broken.length ? 1 : 0);
