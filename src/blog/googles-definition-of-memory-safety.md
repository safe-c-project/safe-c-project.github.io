---
title: Google's definition of memory safety, and how Safe C and Safe C++ meet it
date: 2026-12-09
summary: Google called a rigorously memory-safe C++ subset an open research question. Here is its definition, point by point.
---

Google's [Secure by Design: Google's Perspective on Memory
Safety](https://storage.googleapis.com/gweb-research2023-media/pubtools/7665.pdf) (Rebert and Kern, 2024) defines a
language as rigorously memory safe if it "defaults to a well-delineated safe subset" and code in that subset "is
prevented from causing a spatial, temporal, type, or initialization safety violation". It calls a C++ subset like that
"an open research question".

[Safe C and Safe C++](https://github.com/safe-c-project/safe-c) are built to that definition:

| The paper asks for | Safe C / Safe C++ |
|---|---|
| A safe subset by default | `-fsafe-c` / `-fsafe-cxx` refuse what they cannot check; no flag, pragma or warning setting turns a check off |
| Unsafe code only by explicit opt-in, visible at build time | `__unsafe` blocks and trusted classes, marked in the source; whether a file is checked is set by its compile flag |
| Unsafe code wrapped in APIs that are safe for any caller | `safe::` headers, the Safe C standard library, annotated std and libc headers |
| Spatial safety | `-fbounds-safety` bounds in Safe C; hardened libc++ and bounded iterators in Safe C++, locked on |
| Temporal safety, by compile-time proof as in Rust | ownership and borrow checking at compile time; no garbage collector, no reference counting |
| Type safety: no untagged unions, no `reinterpret_cast` | both refused in Safe C++; in Safe C, no union, cast or `memcpy` turns bytes into a pointer |
| Initialization safety | locals start zeroed; a read before a write is a compile error |

The paper leaves data races out of its definition; Safe C and Safe C++ check them too.

The paper's bar is Google's codebase. The evidence so far is
[ports](https://github.com/safe-c-project/safe-c#evidence) of LevelDB, RE2, yaml-cpp, SQLite and zstd, which are much
smaller. If you have a C or C++ codebase to try it on, [the README](https://github.com/safe-c-project/safe-c#how-to-try-it)
says how, and the [playground](/) runs in the browser.
