---
title: The sort problem, and how Safe C++ checks it
date: 2026-12-09
summary: Baxter argues no static analysis can check a call to std::sort. Safe C++ checks it by allowing only the calls it can prove.
---

In [Why Safety Profiles Failed](https://www.circle-lang.org/draft-profiles.html), Sean Baxter uses one function call
to argue that existing C++ cannot be made memory safe by analysis:

```cpp
std::sort(first, last);
```

The call is only safe if three things hold (section 2.3):

1. "The first and last iterators must point at elements from the same container."
2. "first must not indicate an element that appears after last."
3. "first and last may not be dangling iterators."

None of that is in the types. Two `std::vector<int>::iterator` values look the same whether they come from one vector
or two, in order or reversed, alive or dangling. His conclusion: "There's no realistic static analysis technology to
verify that a call to sort meets its preconditions." The Safe C++ proposal (P3390) answers with a new standard library,
`std2`, and new syntax.

He is right about the general case. An analysis that takes any two iterators and proves they bound one live range has
to follow every iterator through every function, and that does not scale.

## Check fewer calls, not every call

Safe C++ (`clang++ -fsafe-cxx`) does not try to verify an arbitrary iterator pair. It allows only the forms of the call
that are safe by construction, and refuses the rest at compile time:

- A std algorithm takes `X.begin(), X.end()` of one container, or a whole range: `std::ranges::sort(v)`.
- A part of a container is `std::span(v).subspan(i, n)`, which is bounds-checked, passed to a `std::ranges` algorithm.

With that rule, each of Baxter's preconditions becomes something the compiler can see.

**Same container.** Both ends must be named on the same object:

```cpp
void f(std::vector<int> &v1, std::vector<int> &v2) { std::sort(v1.begin(), v2.end()); }
```

```text
error: an iterator range whose ends may come from different containers is not allowed in Safe C++;
       take both ends from the same container
```

**In order.** `X.begin(), X.end()` cannot be written backwards. `std::sort(v.end(), v.begin())` is refused with the
same message as any other pair that is not `X.begin(), X.end()`.

**Not dangling.** This one is the borrow checker's job, not the sort rule's. An iterator borrows the container, and the
borrow ends when the container may change:

```cpp
void f(std::vector<int> &v) {
  auto first = v.begin();
  auto last = v.end();
  v.push_back(1); // may reallocate
  std::sort(first, last);
}
```

```text
error: 'last' points into 'v', which a later call may move or free before 'last' is used
note: this call may move or free what 'v' holds
note: 'last' is used here; keep an index instead of a reference, iterator or view, or take it again after the call
```

## Your own templates

The same pairing rule applies to a template you write that walks an iterator pair. The template is checked from its
body, so its callers get the same rule as `std::sort`:

```cpp
template <class It> int count(It first, It last) {
  int n = 0;
  for (; first != last; ++first) ++n;
  return n;
}
// accepted
int ok(std::vector<int> &v) { return count(v.begin(), v.end()); }
// refused: the ends come from two vectors
int bad(std::vector<int> &v1, std::vector<int> &v2) { return count(v1.begin(), v2.end()); }
```

## What it costs

Some correct code is refused. A template that passes its own iterator pair on to `std::sort` is refused even when the
caller passes `v.begin(), v.end()`, because inside the template the two ends are just two parameters:

```cpp
template <class It> void my_sort(It first, It last) { std::sort(first, last); } // refused
template <class R> void my_sort(R &r) { std::ranges::sort(r); }                // accepted
```

The fix is the second form: pass the range, not its ends. Since C++20, `std::ranges` passes a sequence as one value, and
that is most of what a safe sort needs. The standard library already has the shape Baxter asks for; Safe C++ makes the
iterator-pair forms that can go wrong a compile error and leaves the rest of the library as it is.

## Try it

Every example here is a program in [p3390-vs-fsafe-cxx](https://github.com/safe-c-project/p3390-vs-fsafe-cxx), with the
compiler's output next to it:
[same container](https://github.com/safe-c-project/p3390-vs-fsafe-cxx/tree/main/profiles-claims/01-sort-mixed-containers),
[reversed](https://github.com/safe-c-project/p3390-vs-fsafe-cxx/tree/main/profiles-claims/02-sort-reversed),
[dangling](https://github.com/safe-c-project/p3390-vs-fsafe-cxx/tree/main/profiles-claims/03-sort-dangling),
[templates](https://github.com/safe-c-project/p3390-vs-fsafe-cxx/tree/main/profiles-claims/04-template-checked-from-body).
They also run in the [playground](/): pick C++ and paste one in.
