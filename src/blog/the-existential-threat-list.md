---
title: Helge Penne's list of what C++ can't do, run through Safe C++
date: 2026-12-11
summary: In "The existential threat against C++" (NDC TechTown 2024), Helge Penne lists what a memory-safe C++ would need and calls most of it impossible without a new language. Here is each item, compiled.
---

[The existential threat against C++ and where to go from here](https://www.youtube.com/watch?v=gG4BJ23BFBE) is a good
talk. Penne has done secure C++ at Thales for 11 years. His conclusion is that a memory-safe C++ needs a borrow checker,
a new standard library, no iterators and no undefined behavior, which "will break all C++ code bases" and be a new
language.

Here is each thing he says has to change, and what `-fsafe-cxx` does with his examples. Each link opens the example in
the playground.

| Penne says | Safe C++ | Try it |
|---|---|---|
| Pointer arithmetic has to go | refused: "pointer arithmetic is not allowed in Safe C++; use std::span, a container or an index" | [example](https://safe-c-project.github.io/#lang=cpp&code=Ly8gIldlIGhhdmUgdG8gZm9yYmlkIHBvaW50ZXIgYXJpdGhtZXRpYy4iCmludCBzZWNvbmQoaW50ICpwKSB7CiAgcmV0dXJuICoocCArIDEpOwp9Cg) |
| Bounds checks are opt-in, so nobody uses them in production | hardened libc++ bounds checks are locked on; no flag turns them off | |
| A pointer to B stored in C dangles when A is deleted; banning stored pointers "breaks everything" | a raw pointer field is refused; store an owner or an index, or declare a view class with `[[gsl::Pointer]]` and lifetime parameters | [example](https://safe-c-project.github.io/#lang=cpp&code=Ly8gQSBvd25zIGEgQi4gQyBrZWVwcyBhIHBvaW50ZXIgdG8gdGhhdCBCLgovLyBEZWxldGUgdGhlIEEgYW5kIEMgaXMgbGVmdCBkYW5nbGluZy4KI2luY2x1ZGUgPG1lbW9yeT4Kc3RydWN0IEIgeyBpbnQgeCA9IDA7IH07CnN0cnVjdCBBIHsgc3RkOjp1bmlxdWVfcHRyPEI-IGIgPSBzdGQ6Om1ha2VfdW5pcXVlPEI-KCk7IH07CnN0cnVjdCBDIHsgQiAqZGVwID0gbnVsbHB0cjsgfTsK) |
| `B &b = getB(a); whatever(a); b.f();` across translation units: "nothing the compiler can do" | refused: "'b' points into 'a', which a later call may move or free before 'b' is used". The declaration alone is enough | [example](https://safe-c-project.github.io/#lang=cpp&code=Ly8gZ2V0QiBhbmQgd2hhdGV2ZXIgYXJlIGluIGFub3RoZXIgdHJhbnNsYXRpb24gdW5pdC4KLy8gd2hhdGV2ZXIoYSkgaGFwcGVucyB0byBkZWxldGUgdGhlIEIuICJOb3RoaW5nIHRoZSBjb21waWxlciBjYW4gZG8uIgpzdHJ1Y3QgQiB7IHZvaWQgZigpOyB9OwpzdHJ1Y3QgQTsKQiAmZ2V0QihBICZhKTsKdm9pZCB3aGF0ZXZlcihBICZhKTsKdm9pZCB1c2UoQSAmYSkgewogIEIgJmIgPSBnZXRCKGEpOwogIHdoYXRldmVyKGEpOwogIGIuZigpOwp9Cg) |
| Iterators are fundamentally unsafe and need a new standard library | same rule: `auto it = v.begin(); v.push_back(1); *it` is refused. `std::vector` and its iterators stay | [example](https://safe-c-project.github.io/#lang=cpp&code=Ly8gIkl0ZXJhdG9ycyBhcmUgZnVuZGFtZW50YWxseSB1bnNhZmUuIgojaW5jbHVkZSA8dmVjdG9yPgppbnQgZmlyc3Qoc3RkOjp2ZWN0b3I8aW50PiAmdikgewogIGF1dG8gaXQgPSB2LmJlZ2luKCk7CiAgdi5wdXNoX2JhY2soMSk7CiAgcmV0dXJuICppdDsKfQo) |
| Uninitialized reads | refused: "variable 'x' is uninitialized when used here" | [example](https://safe-c-project.github.io/#lang=cpp&code=aW50IGYoKSB7CiAgaW50IHg7CiAgcmV0dXJuIHg7Cn0K) |
| `std::optional` and `unique_ptr` should trap when empty | better: dereferencing one that may be empty is refused at compile time ("dereferencing 'o', which may be null here is not allowed in Safe C++") | |
| Threads invite data races | a thread gets only what it owns; sharing goes through `shared_ptr<const T>`, atomics or a class that locks its own mutex | [example](https://safe-c-project.github.io/#lang=cpp&code=Ly8gIlRocmVhZCBwcmltaXRpdmVzIGludml0ZSBkYXRhIHJhY2VzLiIKI2luY2x1ZGUgPHRocmVhZD4Kdm9pZCBjb3VudCgpIHsKICBpbnQgbiA9IDA7CiAgc3RkOjpqdGhyZWFkIHQoWyZdIHsgbisrOyB9KTsKICBuKys7Cn0K) |
| Safety must be on by default | it's per file, set by the compile flag; no flag, pragma or warning setting turns a check off inside a checked file | |
| Migrating to Circle or safe Carbon means restructuring for a borrow checker and rewriting for a new library | the ports keep `std::vector`, `std::string` and the rest; 95 to 98% of the changed lines in RE2, LevelDB and yaml-cpp are plain C++ | |
| Static analysis only sees one translation unit | the checks are per function, from signatures, so they don't need the whole program | |

Where he's right: it is a restriction. A raw pointer field, `new`, a mutable global or `std::thread` with a by-reference
lambda doesn't compile, and some code has to be rewritten. Undefined behavior isn't all gone either: what the checker
can't prove is refused or traps, and anything left is a bug in the checker. The difference from his picture is that the
result is still C++, compiled by Clang, calling the same standard library.
