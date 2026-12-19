#include <cstdio>
#include <string>

void append(std::string &out, const std::string &in) { out += in; }

// const on both: any number of shared borrows may overlap.
size_t lengths(const std::string &a, const std::string &b) { return a.size() + b.size(); }

int main() {
  std::string s = std::string("abc");
  std::string t = std::string("def");
  append(s, t);  // ok: two different strings
  std::printf("%zu\n", lengths(s, s));  // ok: neither can write
}
