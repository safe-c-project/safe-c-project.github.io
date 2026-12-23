// The before/after examples in the landing page carousel. Each `before` is refused by the compiler with
// `error` (its first error line, copied from the compiler) and each `after` compiles with no errors.
// Re-check them with the compiler after changing any of them.

export type Example = { title: string; lang: "c" | "cpp"; before: string; error: string;
  // Where the compiler points its first error in `before`: [line, column, length], 1-based. Set by the carousel scripts.
  mark: [number, number, number];
  // The line to tint, when the damage is done on another line than the one the compiler names.
  hit?: number;
  after: string; why: string;
  // The compiler's note under the error, shown when it names the fix (the check to write).
  note?: string;
  // The same program in Rust and rustc's error, shown beside the C++ one.
  rust?: { code: string; error: string; mark: [number, number, number] } };

// The two short examples on the "Works on C++ and C" card: `code` is refused with `error`, and `fixed`
// compiles with no diagnostics.
export type Short = { lang: "c" | "cpp"; label: string; code: string; error: string; note?: string; mark: [number, number, number]; fixed: string; fix: string };
export const SHORT_EXAMPLES: Short[] = [
  {
    lang: "cpp",
    label: "C++",
    code: `int sum(const int *p, int n) {
  int s = 0;
  for (int i = 0; i < n; i++)
    s += p[i];  // nothing ties n to p
  return s;
}`,
    error: "'p[i]' indexes a C array or raw pointer; nothing checks that the index is in bounds [SCX0036]",
    note: "use std::array, std::vector or std::span, whose operator[] is checked",
    mark: [4, 10, 4],
    fixed: `#include <span>
// pointer and length together
int sum(std::span<const int> xs) {
  int s = 0;
  for (int x : xs)
    s += x;
  return s;
}`,
    fix: "A pointer and a length can disagree. A `std::span` carries both, and a range-for can't run past the end.",
  },
  {
    lang: "c",
    label: "C",
    code: `#include <stdlib.h>
#include <string.h>
void scratch(size_t n) {
  // buf owns the block
  char *_Owned buf = malloc(n);
  if (!buf) return;
  memset(buf, 0, n);
  free(buf);
  free(buf);  // double free
}`,
    error: "'buf' is freed after it was freed on line 8 [SC0001]",
    mark: [9, 3, 4],
    fixed: `#include <stdlib.h>
#include <string.h>
void scratch(size_t n) {
  // buf owns the block
  char *_Owned buf = malloc(n);
  if (!buf) return;
  memset(buf, 0, n);
  free(buf);  // freed once
}`,
    fix: "`_Owned` marks `buf` as the one owner of the block. A leak, a second `free` or a use after `free` is a compile error.",
  },
];

export const CXX_EXAMPLES: Example[] = [
  {
    title: "Pointer and length",
    lang: "cpp",
    before: `int sum(const int *a, int n) {
  int s = 0;
  // nothing ties n to a
  for (int i = 0; i < n; i++) s += a[i];
  return s;
}`,
    error: "'a[i]' indexes a C array or raw pointer; nothing checks that the index is in bounds [SCX0036]",
    mark: [4,36,1],
    after: `#include <span>
// pointer and length together
int sum(std::span<const int> a) {
  int s = 0;
  for (size_t i = 0; i < a.size(); i++) s += a[i];
  return s;
}`,
    why: "`std::span` keeps the pointer and its length together, and its `operator[]` is bounds checked. Callers can pass a vector or a `std::array` as is.",
  },
  {
    title: "Lifetimes, inferred",
    lang: "cpp",
    before: `#include <string>
#include <string_view>
std::string_view longest(std::string_view a,
    std::string_view b) {
  return a.size() >= b.size() ? a : b;
}
std::string_view pick(std::string_view a) {
  // a local string
  std::string b = "hi";
  // may return a view of b
  return longest(a, b);
}`,
    error: "stack memory associated with local variable 'b' is returned [SCX0215]",
    mark: [11,21,1],
    rust: {
      code: `fn longest<'a>(a: &'a str, b: &'a str)
    -> &'a str {
    if a.len() >= b.len() { a } else { b }
}
fn pick(a: &str) -> &str {
    let b = String::from("hi");
    longest(a, &b)
}`,
      error: "error[E0515]: cannot return value referencing local variable `b`",
      mark: [7,5,14],
    },
    after: `#include <string>
#include <string_view>
std::string_view longest(std::string_view a,
    std::string_view b) {
  return a.size() >= b.size() ? a : b;
}
std::string_view pick(std::string_view a) {
  // a literal lives forever
  return longest(a, "hi");
}`,
    why: "Rust needs `<'a>` to say the result borrows from `a` or `b`. Safe C++ infers it from the body of `longest`. With no body to read, it assumes the result borrows from every reference and view argument, unless one is marked `[[clang::lifetimebound]]`.",
  },
  {
    title: "Walking a string with a pointer",
    lang: "cpp",
    before: `int count_spaces(const char *s) {
  int n = 0;
  for (const char *p = s; *p; ++p)  // nothing keeps p inside s
    if (*p == ' ') n++;
  return n;
}`,
    error: "pointer arithmetic is not allowed; the result can point outside the object, and nothing checks it [SCX0055]",
    mark: [3,31,3],
    after: `#include <string_view>
int count_spaces(std::string_view s) {
  int n = 0;
  // stops at the end of s
  for (char c : s)
    if (c == ' ') n++;
  return n;
}`,
    why: "Take a `std::string_view` and loop over its characters. The loop stops at the end of the string, with no pointer math. Callers can still pass a `const char *`.",
  },
  {
    title: "Reference kept across push_back",
    lang: "cpp",
    before: `#include <vector>
int first_then_add(std::vector<int> &v) {
  // points into the buffer
  int &first = v[0];
  // may move the buffer
  v.push_back(1);
  return first;  // use after free
}`,
    error: "'first' points into 'v', which a later call may move or free before 'first' is used [SCX0004]",
    mark: [2,20,19],
    hit: 6,
    after: `#include <vector>
int first_then_add(std::vector<int> &v) {
  // an index stays valid
  size_t first = 0;
  v.push_back(1);
  return v[first];
}`,
    why: "Keep the index, not the reference. `push_back` may move the elements to new memory, which leaves `first` dangling; `v[first]` reads the element where it is now.",
  },
  {
    title: "Iterator kept across erase",
    lang: "cpp",
    before: `#include <vector>
void drop_negatives(std::vector<int> &v) {
  for (auto it = v.begin(); it != v.end(); ++it)
    // it is invalid after this
    if (*it < 0) v.erase(it);
}`,
    error: "'it' points into 'v', which a later call may move or free before 'it' is used [SCX0004]",
    mark: [2,21,19],
    hit: 5,
    after: `#include <vector>
void drop_negatives(std::vector<int> &v) {
  // no iterator kept
  std::erase_if(v, [](int x) { return x < 0; });
}`,
    why: "`erase` frees the element `it` points to, so the next `++it` is a use after free. `std::erase_if` removes every match in one call and doesn't leave an iterator behind.",
  },
  {
    title: "new and delete",
    lang: "cpp",
    before: `struct Node { int value = 0; };
int make_and_read() {
  // nothing says who deletes it
  Node *n = new Node{42};
  int r = n->value;
  delete n;
  return r;
}`,
    error: "'new' is not allowed; a raw owning pointer could be freed twice or used after it is freed [SCX0048]",
    mark: [4,13,3],
    after: `#include <memory>
struct Node { int value = 0; };
int make_and_read() {
  // deleted when n ends
  auto n = std::make_unique<Node>(42);
  int r = n->value;
  return r;
}`,
    why: "`std::make_unique` returns an owner that deletes the node when it goes out of scope, so there is no `delete` to forget or run twice.",
  },
  {
    title: "View of a local string",
    lang: "cpp",
    before: `#include <string>
#include <string_view>
std::string_view user_name(int id) {
  std::string s = "user" + std::to_string(id);
  // a view of s, which ends here
  return s;
}`,
    error: "stack memory associated with local variable 's' is returned [SCX0215]",
    mark: [6,10,1],
    after: `#include <string>
#include <string_view>
std::string user_name(int id) {
  std::string s = "user" + std::to_string(id);
  return s;  // moves the string out
}`,
    why: "Return the `std::string` itself. The view pointed into `s`, which is destroyed when the function returns; the string is moved out to the caller instead.",
  },
  {
    title: "C array and a manual size",
    lang: "cpp",
    before: `int last() {
  int a[4] = {1, 2, 3, 4};
  int n = sizeof(a) / sizeof(a[0]);
  return a[n - 1];  // not checked
}`,
    error: "'a[n - 1]' indexes a C array or raw pointer; nothing checks that the index is in bounds [SCX0036]",
    mark: [4,10,1],
    after: `#include <array>
int last() {
  std::array<int, 4> a = {1, 2, 3, 4};
  int n = a.size();
  // checked against a.size()
  return a[n - 1];
}`,
    why: "`std::array` has a size and a checked `operator[]`, so `a.size()` replaces the `sizeof` math and a bad index stops the program instead of reading past the end.",
  },
  {
    title: "Mutable global",
    lang: "cpp",
    before: `int hits = 0;
void record_hit() {
  hits++;  // two threads can race
}`,
    error: "'hits' is a mutable global or static; any function could change it while a caller holds a borrow into it [SCX0024]",
    mark: [1,5,4],
    after: `#include <atomic>
std::atomic<int> hits = 0;
void record_hit() {
  hits++;  // one atomic step
}`,
    why: "Two threads could run `hits++` at the same time. With `std::atomic<int>` each increment is one indivisible step. For state that is not a counter, pass it as a parameter.",
  },
  {
    title: "Comparator with writable references",
    lang: "cpp",
    before: `#include <algorithm>
#include <string>
#include <vector>
bool shorter(std::string &a, std::string &b) {
  return a.size() < b.size();
}
void sort_words(std::vector<std::string> &w) {
  // may pass one element twice
  std::sort(w.begin(), w.end(), shorter);
}`,
    error: "std::sort may call 'shorter' with the same element as both arguments, and 'shorter' takes mutable references; two mutable views of one element are not allowed [SCX0031]",
    mark: [9,33,7],
    after: `#include <algorithm>
#include <string>
#include <vector>
bool shorter(const std::string &a, const std::string &b) {
  return a.size() < b.size();
}
void sort_words(std::vector<std::string> &w) {
  // shorter only reads
  std::sort(w.begin(), w.end(), shorter);
}`,
    why: "`std::sort` may pass the same element as both arguments, so two writable references could point at one object. With `const` references the comparator only reads.",
  },
  {
    title: "Use after std::move",
    lang: "cpp",
    before: `#include <memory>
int read_moved() {
  auto p = std::make_unique<int>(7);
  // p is null now
  auto q = std::move(p);
  return *p;  // null dereference
}`,
    error: "'p' is used after it was moved from; assign it a new value first [SCX0217]",
    mark: [6,11,1],
    after: `#include <memory>
int read_moved() {
  auto p = std::make_unique<int>(7);
  auto q = std::move(p);
  return *q;  // q owns the int
}`,
    why: "After `std::move(p)`, `p` is null and the int belongs to `q`. Read it through `q`, the pointer that owns it now.",
  },
];

export const C_EXAMPLES: Example[] = [
  {
    title: "Pointer and length",
    lang: "c",
    before: `int sum(int n, const int *a) {
  int s = 0;
  // nothing ties n to a
  for (int i = 0; i < n; i++) s += a[i];
  return s;
}`,
    error: "array subscript on single pointer 'a' must use a constant index of 0 to be in bounds",
    mark: [4,37,3],
    after: `// a points to n ints
int sum(int n, const int *__counted_by(n) a) {
  int s = 0;
  for (int i = 0; i < n; i++) s += a[i];
  return s;
}`,
    why: "`__counted_by(n)` ties the pointer to its length. Every `a[i]` is then in bounds or checked against `n`, and a caller has to pass a buffer with at least `n` elements.",
  },
  {
    title: "Bounds proven at compile time",
    lang: "c",
    before: `#include <stddef.h>
__bounds_proven int sum3(const int *__counted_by(n) a,
                         size_t n, size_t i) {
  // nothing proves i < n
  return a[i] + a[i + 1] + a[i + 2];
}`,
    error: "Safe C cannot prove 'i < n' for 'a[i]' ('a' holds 'n' elements) [SC0031]",
    note: "'i' is a parameter: check it first, for example: if (i >= n) return -1; or have the caller pass '&a[i]' instead of 'a' and 'i'",
    mark: [5,10,1],
    after: `#include <stddef.h>
__bounds_proven int sum3(const int *__counted_by(n) a,
                         size_t n, size_t i) {
  // proves all three reads
  if (n < 3 || i > n - 3)
    return 0;
  return a[i] + a[i + 1] + a[i + 2];
}`,
    why: "In a `__bounds_proven` function, an index that can't be proven is a compile error, not a run-time check. One check before the reads proves all three, so this function has no bounds checks left at run time.",
  },
  {
    title: "malloc never freed",
    lang: "c",
    before: `#include <stdlib.h>
int square(int n) {
  int *sq = malloc(sizeof(int));
  if (!sq) return 0;
  *sq = n * n;
  return *sq;  // sq is never freed
}`,
    error: "'sq' still owns memory when the function returns; free it first, or give it away ('sq' is an owner because its initializer returns one) [SC0004]",
    mark: [6,3,6],
    after: `#include <stdlib.h>
int square(int n) {
  int *_Owned _Nullable sq = malloc(sizeof(int));
  if (!sq) return 0;
  *sq = n * n;
  int r = *sq;
  free(sq);  // freed exactly once
  return r;
}`,
    why: "Free the block before returning. `_Owned` marks `sq` as the one owner of the block, so a missing `free` or a second `free` is a compile error.",
  },
  {
    title: "Use after free",
    lang: "c",
    before: `#include <stdlib.h>
int square(int n) {
  int *_Owned _Nullable sq = malloc(sizeof(int));
  if (!sq) return 0;
  *sq = n * n;
  free(sq);
  return *sq;  // use after free
}`,
    error: "'sq' is read after it was freed on line 6 [SC0001]",
    mark: [7,10,3],
    after: `#include <stdlib.h>
int square(int n) {
  int *_Owned _Nullable sq = malloc(sizeof(int));
  if (!sq) return 0;
  *sq = n * n;
  int r = *sq;  // read before the free
  free(sq);
  return r;
}`,
    why: "Read the value before the `free`. After `free(sq)` the pointer is dead, and any use of it is an error.",
  },
  {
    title: "Null pointer used without a check",
    lang: "c",
    before: `int first(const int *_Nullable p) {
  return *p;  // p may be null
}`,
    error: "dereference of nullable pointer 'const int *__single _Nullable' [SC0023]",
    mark: [2,10,2],
    after: `int first(const int *_Nullable p) {
  // after this, p isn't null
  if (!p) return 0;
  return *p;
}`,
    why: "Test the pointer before using it. A `_Nullable` pointer can be dereferenced only on a path where it is known not to be null.",
  },
  {
    title: "Index past the end",
    lang: "c",
    before: `int last(void) {
  int a[4] = {1, 2, 3, 4};
  return a[4];  // the last index is 3
}`,
    error: "array index 4 is past the end of the array (that has type 'int[4]') [SC0032]",
    mark: [3,10,3],
    after: `int last(void) {
  int a[4] = {1, 2, 3, 4};
  return a[3];  // in bounds
}`,
    why: "Use an index inside the array. A constant index is checked at compile time; any other index gets a bounds check at run time.",
  },
  {
    title: "Pointer to a local",
    lang: "c",
    before: `int *counter(void) {
  int n = 0;
  return &n;  // n ends here
}`,
    error: "this returns a pointer to 'n', which ends with the function [SC0011]",
    mark: [3,3,6],
    after: `#include <stdlib.h>
int *_Owned _Nullable counter(void) {
  int *_Owned _Nullable n = calloc(1, sizeof(int));
  return n;  // the caller owns it now
}`,
    why: "`n` ends when the function returns, so its address would point at dead stack memory. Return a heap block instead; the caller owns it and frees it.",
  },
  {
    title: "strcpy into a fixed buffer",
    lang: "c",
    before: `#include <stdio.h>
#include <string.h>
void greet(const char *name) {
  char buf[16];
  // name may be longer than 16
  strcpy(buf, name);
  puts(buf);
}`,
    error: "'strcpy' is unavailable: unavailable with -fbounds-safety. Use strlcpy instead.",
    mark: [6,3,6],
    after: `#include <stdio.h>
#include <string.h>
void greet(const char *name) {
  char buf[16];
  // stops at the end of buf
  strlcpy(buf, name, sizeof buf);
  puts(buf);
}`,
    why: "`strcpy` copies all of `name`, however long it is. `strlcpy` stops at `sizeof buf`, so a long name is cut short instead of writing past the end of `buf`.",
  },
  {
    title: "Struct holding a borrowed pointer",
    lang: "c",
    before: `struct reader {
  // who keeps this alive?
  const char *data;
  int pos;
};`,
    error: "'data' stores a borrow, which nothing can end when its owner does; mark the struct '_View' if it only lives in locals and parameters, declare the field '_Owned' if it frees what it points to, '_Static' if it points to a literal or a global, or keep an index [SC0011]",
    mark: [3,15,4],
    after: `// can't outlive what it borrows
struct _View reader {
  const char *data;
  int pos;
};`,
    why: "Mark the struct `_View`. A view can hold any number of borrowed pointers. It lives only in locals and parameters, and the compiler checks each pointer in it ends before what it points to is freed.",
  },
  {
    title: "Read before it is set",
    lang: "c",
    before: `int pick(int c) {
  int x;
  // set on one path only
  if (c) x = 1;
  return x;
}`,
    error: "variable 'x' is used uninitialized whenever 'if' condition is false [SC0018]",
    mark: [4,7,1],
    after: `int pick(int c) {
  int x = 0;  // set on every path
  if (c) x = 1;
  return x;
}`,
    why: "Give `x` a value on every path. With `int x = 0;` the path where `c` is 0 returns 0 instead of whatever was on the stack.",
  },
  {
    title: "Mutable global",
    lang: "c",
    before: `int hits;
void record_hit(void) {
  hits++;  // two threads can race
}`,
    error: "'hits' can be changed by any thread, so two threads could race on it; declare it '_Thread_local' (one per thread, the same as now in a program with one thread), '_Atomic', '_Guarded_by(lock)', 'const' if it never changes, or mark it '__unsafe' if one thread sets it before the others start [SC0024]",
    mark: [1,5,4],
    after: `// one per thread
int _Thread_local hits;
void record_hit(void) {
  hits++;
}`,
    why: "`_Thread_local` gives each thread its own `hits`, so two threads cannot race on it. Use `_Atomic int` instead if all threads share one count.",
  },
];
