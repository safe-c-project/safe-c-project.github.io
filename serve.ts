// Static server for a built site: bun serve.ts [dir] [port]. Serves clang.wasm.gz as a plain
// file with no Content-Encoding, as GitHub Pages does, since the playground decompresses it itself.
import { resolve } from "node:path";

const root = resolve(process.argv[2] ?? "_site");
const port = Number(process.argv[3] ?? 8020);
Bun.serve({
  port,
  async fetch(req) {
    let path = decodeURIComponent(new URL(req.url).pathname);
    if (path.includes("..")) return new Response("bad path", { status: 400 });
    if (path.endsWith("/")) path += "index.html";
    let file = Bun.file(root + path);
    if (!(await file.exists())) {
      // GitHub Pages redirects /docs/rules to /docs/rules/; serving the index is close enough here.
      file = Bun.file(`${root}${path}/index.html`);
      // Like GitHub Pages: a missing path gets 404.html (which sends old docs links to GitHub).
      if (!(await file.exists())) return new Response(Bun.file(`${root}/404.html`), { status: 404 });
    }
    return new Response(file);
  },
});
console.log(`http://localhost:${port}/ serving ${root}`);
