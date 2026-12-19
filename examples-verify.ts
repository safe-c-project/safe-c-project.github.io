// Compiles every landing page example (examples.ts) and checks it still matches what the page shows: each refused
// program's first error, its note and where the squiggle goes ([line, column, length], length from the caret
// line), each Rust program's first error and span, and that each accepted program compiles with no diagnostics.
//
// Usage: bun examples-verify.ts --clang <Safe C clang> (clang++ is taken from the same directory)
import { mkdtempSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { C_EXAMPLES, CXX_EXAMPLES, SHORT_EXAMPLES } from "./examples";

const argv = process.argv.slice(2);
const clang = argv[argv.indexOf("--clang") + 1];
if (!argv.includes("--clang") || !clang) { console.error("usage: bun examples-verify.ts --clang <clang>"); process.exit(2); }
const dir = mkdtempSync(join(tmpdir(), "examples-"));
const sdk = process.platform === "darwin"
  ? ["-isysroot", Bun.spawnSync(["xcrun", "--show-sdk-path"]).stdout.toString().trim()] : [];

type Mark = [number, number, number];
let failures = 0, checked = 0;
const fail = (msg: string) => { failures++; console.log("FAIL " + msg); };

function compile(lang: "c" | "cpp", code: string) {
  const file = join(dir, `t.${lang}`);
  writeFileSync(file, code + "\n");
  const cmd = lang === "c"
    ? [clang, "-fsafe-c", ...sdk, "-fsyntax-only", file]
    : [join(dirname(clang), "clang++"), "-fsafe-cxx", "-std=c++20", ...sdk, "-fsyntax-only", file];
  const r = Bun.spawnSync(cmd, { stdout: "pipe", stderr: "pipe" });
  return r.stderr.toString();
}

// First "error:" line, its location and squiggle length, and the note that follows it, if any.
function firstError(out: string) {
  const lines = out.split("\n");
  const i = lines.findIndex((l) => /^\S+:\d+:\d+: error: /.test(l));
  if (i < 0) return null;
  const m = lines[i].match(/:(\d+):(\d+): error: (.*?)(?: \[-W[^\]]*\])?$/)!;
  const caret = lines.slice(i + 1, i + 4).find((l) => /^\s*\|\s*[\s~]*\^/.test(l)) ?? "";
  const len = (caret.split("|")[1] ?? "").trim().length;
  const noteLine = lines.slice(i + 1, i + 6).find((l) => /: note: /.test(l));
  const note = noteLine?.replace(/^.*?: note: /, "");
  return { error: m[3], mark: [+m[1], +m[2], len] as Mark, note };
}

function rustError(code: string) {
  const file = join(dir, "t.rs");
  writeFileSync(file, code + "\n");
  const r = Bun.spawnSync(["rustc", "--edition", "2021", "--crate-type", "lib", "--error-format=json", "--emit=metadata", "-o", "/dev/null", file], { stderr: "pipe" });
  for (const l of r.stderr.toString().split("\n")) {
    if (!l.startsWith("{")) continue;
    const d = JSON.parse(l);
    if (d.level !== "error") continue;
    const sp = d.spans.find((s: any) => s.is_primary);
    return { error: `error[${d.code?.code}]: ${d.message}`, mark: [sp.line_start, sp.column_start, sp.byte_end - sp.byte_start] as Mark };
  }
  return null;
}

// A caret with no ~ range says only where the error starts, so the page may underline the whole token.
const same = (a: Mark, b: Mark) => a[0] === b[0] && a[1] === b[1] && (a[2] <= 1 || a[2] === b[2]);
function refused(name: string, lang: "c" | "cpp", code: string, error: string, mark: Mark, note?: string) {
  checked++;
  const e = firstError(compile(lang, code));
  if (!e) return fail(`${name}: compiles, page shows it refused`);
  if (e.error !== error) fail(`${name}: error is now\n  ${e.error}\npage shows\n  ${error}`);
  if (!same(e.mark, mark)) fail(`${name}: error at [${e.mark}], page marks [${mark}]`);
  if (note !== undefined && e.note !== note) fail(`${name}: note is now\n  ${e.note}\npage shows\n  ${note}`);
}
function accepted(name: string, lang: "c" | "cpp", code: string) {
  checked++;
  const out = compile(lang, code).trim();
  if (out) fail(`${name}: accepted version has diagnostics:\n${out}`);
}

for (const e of [...CXX_EXAMPLES, ...C_EXAMPLES]) {
  const name = `${e.lang} "${e.title}"`;
  refused(name, e.lang, e.before, e.error, e.mark, e.note);
  accepted(name, e.lang, e.after);
  if (e.rust) {
    checked++;
    const r = rustError(e.rust.code);
    if (!r) fail(`${name}: Rust version compiles, page shows it refused`);
    else {
      if (r.error !== e.rust.error) fail(`${name}: rustc error is now\n  ${r.error}\npage shows\n  ${e.rust.error}`);
      if (!same(r.mark, e.rust.mark)) fail(`${name}: rustc error at [${r.mark}], page marks [${e.rust.mark}]`);
    }
  }
}
for (const s of SHORT_EXAMPLES) {
  refused(`card ${s.label}`, s.lang, s.code, s.error, s.mark, s.note);
  accepted(`card ${s.label}`, s.lang, s.fixed);
}
console.log(`${checked} checks, ${failures} failed`);
process.exit(failures || !checked ? 1 : 0);
