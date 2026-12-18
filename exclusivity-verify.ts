// Runs rustc and Safe C++ on the /docs/exclusivity/ examples (src/exclusivity/) and checks each one still
// fails with its expected first error, and that the lines the page marks as accepted get no diagnostic.
// The page's squiggles and error lines come from src/exclusivity/results.json, which this script writes,
// so the site build needs no compilers. It also checks that every playground link in exclusivity.md opens
// the program file under the marker it sits in, so the links can't drift from the programs.
//
// Usage:
//   bun exclusivity-verify.ts --clang <Safe C++ clang++> [--md <exclusivity.md>] [--write]
// --md defaults to safe-c-docs/exclusivity.md in the checkout that holds the compiler (<root>/build.noindex/bin/clang++).
// Without --write it also fails if results.json differs from what the compilers print now.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { inflateRawSync } from "node:zlib";

export type Mark = [number, number, number]; // line, column, length; 1-based
// notes: [line, text] for the compiler's span labels (rustc) or notes (clang) on that error.
export type Diag = { error: string; mark: Mark; notes: [number, string][] };
export type Results = Record<string, { rust?: Diag; cpp?: Diag; cppOk: number[] }>;

const DIR = join(import.meta.dir, "src", "exclusivity");
export const RESULTS = join(DIR, "results.json");

// What each example must produce: the rustc error code, the start of the clang error, the line both
// point at, and the C++ lines the page shows as accepted where Rust refuses the same thing.
// cleanWithout: the C++ program with these lines removed must compile with no diagnostics. A flow error
// names only one of the calls that end a borrow, so "no diagnostic on line 6" alone doesn't show line 6 is fine.
// clean: the program must compile with no diagnostics at all, warnings included (the accepted example per rule).
const EXPECT: Record<string, { rust?: [string, number]; cpp?: [string, number]; cppOk?: number[]; cleanWithout?: number[]; clean?: true }> = {
  "1ok": { clean: true },
  "2ok": { clean: true },
  "3ok": { clean: true },
  "4ok": { clean: true },
  "1": { rust: ["E0133", 7], cpp: ["a mutable global or static variable is not allowed", 3] },
  "1a": { cpp: ["a mutable global or static variable is not allowed in Safe C++", 4] },
  "1b": { cpp: ["a field holding a raw pointer, reference or view is not allowed in Safe C++", 3] },
  "2": { rust: ["E0499", 8], cpp: ["an argument that overlaps a mutable reference argument", 10] },
  "2a": { cpp: ["an argument that overlaps a mutable reference argument", 7] },
  "2b": { cpp: ["a view that overlaps one already in the container is not allowed in Safe C++", 18] },
  "2c": { rust: ["E0594", 7], cpp: ["a function taking writable references handed to a library function", 16] },
  "3": { rust: ["E0499", 4], cpp: ["'r' points into 'v'", 5], cppOk: [6], cleanWithout: [7] },
  "3a": { cpp: ["the range-for loop's iterator points into 'v', which a later call may move or free", 4] },
  "3b": { cpp: ["'first' points into 's'", 7] },
  "4": { rust: ["E0515", 15], cpp: ["stack memory associated with local variable 'tmp' is returned", 16], cppOk: [4, 5, 6, 7] },
  "4a": { cpp: ["stack memory associated with local variable 'g' is returned", 4] },
  "4b": { rust: ["E0106", 3] },
  "4b-cpp": { cpp: ["temporary object does not live long enough", 8] },
  "4c": { cpp: ["stack memory associated with local variable 'key' is returned", 23], cppOk: [15, 16, 17, 18, 19] },
  "4d": { cpp: ["local variable 'tmp' does not live long enough", 18], cppOk: [15] },
};

// Safe C examples (the md's "Safe C" section): the first error and its line. Not in results.json: the page
// shows them as plain markdown.
const C_EXPECT: Record<string, [string, number]> = {
  "grow": ["two arguments of 'grow' reach the same owner and it may change one", 15],
};

export const SITE = "https://safe-c-project.github.io";
export const RUST_PLAY = "https://play.rust-lang.org/?version=stable&mode=debug&edition=2021&code=";
const LINK_FILE: Record<string, string> = { "Safe C++ playground": "cpp", "Safe C playground": "c", "Rust Playground": "rs" };

// Each playground link in the md, with the marker it sits under: a marker's chunk runs to the next marker or heading.
export function mdLinks(md: string): { key?: string; kind?: string; text: string; url: string; at: number }[] {
  const out: { key?: string; kind?: string; text: string; url: string; at: number }[] = [];
  let key: string | undefined, kind: string | undefined;
  const re = /<!-- (example|cpp-example|cpp-ok|c-example): ([\w-]+) -->|^#{1,6} .*$|\[Open in the ([^\]]+)\]\(([^)\s]*)\)/gm;
  for (const m of md.matchAll(re)) {
    if (m[1]) { kind = m[1]; key = m[2]; }
    else if (m[3]) out.push({ key, kind, text: m[3], url: m[4]!, at: m.index! });
    else key = kind = undefined;
  }
  return out;
}

// The program a link opens, or an error string.
export function decodeLink(text: string, url: string): string | Error {
  const ext = LINK_FILE[text];
  if (!ext) return new Error(`unknown link text "Open in the ${text}"`);
  if (ext === "rs") return url.startsWith(RUST_PLAY) ? decodeURIComponent(url.slice(RUST_PLAY.length)) : new Error("not a Rust Playground link");
  const m = url.match(/^https:\/\/safe-c-project\.github\.io\/playground\/#lang=(c|cpp)&code=d\.([\w-]+)$/);
  if (!m || m[1] !== ext) return new Error(`not a ${ext} playground share link`);
  return inflateRawSync(Buffer.from(m[2]!, "base64url")).toString();
}

function run(args: string[]): string {
  const r = Bun.spawnSync(args, { stdout: "pipe", stderr: "pipe" });
  return r.stdout.toString() + r.stderr.toString();
}

function rust(file: string): Diag | undefined {
  const out = run(["rustc", "--edition", "2021", "--error-format=json", "--emit=metadata", "-o", "/dev/null", file]);
  for (const line of out.split("\n")) {
    if (!line.startsWith("{")) continue;
    const d = JSON.parse(line);
    if (d.level !== "error" || !d.code) continue;
    const s = d.spans.find((x: any) => x.is_primary);
    const len = s.line_end === s.line_start ? s.column_end - s.column_start : 1;
    const notes: [number, string][] = d.spans.filter((x: any) => x.label).map((x: any) => [x.line_start, x.label]);
    notes.sort((a, b) => a[0] - b[0]);
    return { error: `error[${d.code.code}]: ${d.message}`, mark: [s.line_start, s.column_start, len], notes };
  }
}

type ClangDiag = { line: number; col: number; range?: [number, number, number, number]; level: string; msg: string };
function clang(cxx: string, file: string, c = false): ClangDiag[] {
  const args = [cxx, ...(c ? ["-x", "c", "-fsafe-c"] : ["-std=c++23", "-fsafe-cxx"]), "-fsyntax-only", "-fdiagnostics-print-source-range-info", "-fno-color-diagnostics", file];
  if (process.platform === "darwin") args.splice(1, 0, "-isysroot", run(["xcrun", "--show-sdk-path"]).trim());
  const out = run(args);
  const ds: ClangDiag[] = [];
  for (const l of out.split("\n")) {
    if (!l.startsWith(file + ":")) continue;
    const m = l.slice(file.length + 1).match(/^(\d+):(\d+):((?:\{\d+:\d+-\d+:\d+\})*):? (error|warning|note): (.*)$/);
    if (!m) continue;
    const r = m[3]!.match(/\{(\d+):(\d+)-(\d+):(\d+)\}/);
    ds.push({ line: +m[1]!, col: +m[2]!, range: r ? [+r[1]!, +r[2]!, +r[3]!, +r[4]!] : undefined, level: m[4]!,
      msg: m[5]!.replace(/ \[-W[^\]]*\]$/, "") });
  }
  return ds;
}

// clang's caret marks where the diagnostic starts; its source range, when it prints one on that line, is
// the span. With no range the caret is on a token: underline that identifier.
function clangMark(d: ClangDiag, src: string): Mark {
  const r = d.range;
  if (r && r[0] === d.line && r[2] === d.line && r[1] <= d.col && d.col < r[3]) return [d.line, r[1], r[3] - r[1]];
  // A bare caret starts an expression: underline it to where it ends on that line (the first , ; or
  // closing bracket at depth 0), so std::span<Node>(x) is marked whole, not just "std".
  const rest = src.split("\n")[d.line - 1]!.slice(d.col - 1);
  let depth = 0, end = 0;
  for (; end < rest.length; end++) {
    const c = rest[end]!;
    if ("([{<".includes(c)) depth++;
    else if (")]}>".includes(c)) { if (depth === 0) break; depth--; }
    else if ((c === "," || c === ";") && depth === 0) break;
  }
  const span = rest.slice(0, end).trimEnd();
  return [d.line, d.col, span.length || 1];
}

function main(argv: string[]) {
  const ci = argv.indexOf("--clang");
  const cxx = ci >= 0 ? argv[ci + 1] : process.env.SAFE_CXX;
  if (!cxx) { console.error("usage: bun exclusivity-verify.ts --clang <Safe C++ clang++> [--write]"); process.exit(2); }
  const write = argv.includes("--write");
  const results: Results = {};
  let bad = 0;
  const fail = (msg: string) => { console.error("FAIL " + msg); bad++; };
  for (const [name, exp] of Object.entries(EXPECT)) {
    results[name] = { cppOk: exp.cppOk ?? [] };
    // C++-only entries (the "C++ this rule refuses" examples) have no Rust program.
    if (exp.rust) {
      const r = rust(join(DIR, `${name}.rs`));
      if (!r) { fail(`${name}.rs: rustc reports no error`); continue; }
      if (!r.error.startsWith(`error[${exp.rust[0]}]`) || r.mark[0] !== exp.rust[1])
        fail(`${name}.rs: expected ${exp.rust[0]} on line ${exp.rust[1]}, got ${r.error} on line ${r.mark[0]}`);
      results[name]!.rust = r;
    }
    const file = join(DIR, `${name}.cpp`);
    const ds = clang(cxx, file);
    if (exp.clean) {
      if (ds.length) fail(`${name}.cpp: shown as accepted but gets ${ds[0]!.level} on line ${ds[0]!.line}: ${ds[0]!.msg}`);
      continue;
    }
    if (!exp.cpp) continue;
    const fi = ds.findIndex((d) => d.level === "error"), first = ds[fi];
    if (!first) { fail(`${name}.cpp: clang reports no error`); continue; }
    if (!first.msg.startsWith(exp.cpp[0]) || first.line !== exp.cpp[1])
      fail(`${name}.cpp: expected "${exp.cpp[0]}" on line ${exp.cpp[1]}, got "${first.msg}" on line ${first.line}`);
    // A note counts too: a line the error's notes point at is not something Safe C++ accepts.
    for (const d of ds) if (exp.cppOk?.includes(d.line))
      fail(`${name}.cpp: line ${d.line} is shown as accepted but gets ${d.level}: ${d.msg}`);
    const notes: [number, string][] = [];
    for (const d of ds.slice(fi + 1)) { if (d.level !== "note") break; notes.push([d.line, "note: " + d.msg]); }
    if (exp.cleanWithout) {
      const tmp = join(tmpdir(), `exclusivity-${name}-clean.cpp`);
      writeFileSync(tmp, readFileSync(file, "utf8").split("\n").filter((_, i) => !exp.cleanWithout!.includes(i + 1)).join("\n"));
      const left = clang(cxx, tmp);
      if (left.length) fail(`${name}.cpp without lines ${exp.cleanWithout}: expected no diagnostics, got "${left[0]!.msg}" on line ${left[0]!.line}`);
    }
    results[name]!.cpp = { error: `error: ${first.msg}`, mark: clangMark(first, readFileSync(file, "utf8")), notes };
  }
  for (const [name, [msg, line]] of Object.entries(C_EXPECT)) {
    const first = clang(cxx, join(DIR, `${name}.c`), true).find((d) => d.level === "error");
    if (!first || !first.msg.startsWith(msg) || first.line !== line)
      fail(`${name}.c: expected "${msg}" on line ${line}, got ${first ? `"${first.msg}" on line ${first.line}` : "no error"}`);
  }

  // Links: each one opens its marker's program, and each marker has the links its kind needs.
  const mi = argv.indexOf("--md");
  const mdPath = mi >= 0 ? argv[mi + 1]! : join(dirname(cxx), "../../safe-c-docs/exclusivity.md");
  if (!existsSync(mdPath)) fail(`${mdPath}: not found; pass --md`);
  else {
    const md = readFileSync(mdPath, "utf8");
    const links = mdLinks(md);
    const seen = new Map<string, string[]>();
    for (const l of links) {
      const where = `exclusivity.md line ${md.slice(0, l.at).split("\n").length}`;
      if (!l.key) { fail(`${where}: "Open in the ${l.text}" is under no example marker`); continue; }
      const ext = LINK_FILE[l.text], file = join(DIR, `${l.key}.${ext}`);
      const got = decodeLink(l.text, l.url);
      if (got instanceof Error) { fail(`${where}: ${got.message}`); continue; }
      if (!existsSync(file)) { fail(`${where}: no program ${l.key}.${ext}`); continue; }
      if (got !== readFileSync(file, "utf8")) fail(`${where}: link does not open ${l.key}.${ext}; regenerate it from the file`);
      seen.set(`${l.kind} ${l.key}`, [...(seen.get(`${l.kind} ${l.key}`) ?? []), ext!]);
    }
    // A pair needs its C++ and Rust links; a single pane its one link. A marker alone (4b) shows no code in the md.
    const need: Record<string, string[]> = { example: ["cpp", "rs"], "cpp-example": ["cpp"], "cpp-ok": ["cpp"], "c-example": ["c"] };
    for (const m of md.matchAll(/<!-- (example|cpp-example|cpp-ok|c-example): ([\w-]+) -->\n(.)/g)) {
      if (m[1] === "example" && m[3] !== "`") continue;
      const got = (seen.get(`${m[1]} ${m[2]}`) ?? []).sort().join(","), want = need[m[1]!]!.sort().join(",");
      if (got !== want) fail(`exclusivity.md ${m[1]} ${m[2]}: links to [${got}], expected [${want}]`);
    }
    for (const k of Object.keys(C_EXPECT)) if (!seen.has(`c-example ${k}`)) fail(`exclusivity.md: no c-example marker for ${k}.c`);
    console.log(`links: ${links.length} checked`);
  }

  const json = JSON.stringify(results, null, 1) + "\n";
  if (write) writeFileSync(RESULTS, json);
  else if (!existsSync(RESULTS) || readFileSync(RESULTS, "utf8") !== json)
    fail(`${RESULTS} is out of date with the compilers; rerun with --write and commit it`);
  console.log(bad ? `${bad} failure(s)` : `ok: ${Object.keys(EXPECT).length} examples${write ? ", wrote results.json" : ""}`);
  process.exit(bad ? 1 : 0);
}

if (import.meta.main) main(process.argv.slice(2));
