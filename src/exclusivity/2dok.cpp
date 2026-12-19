#include <cstdio>
#include <string>

void append(std::string &out, const std::string &in) { out += in; }

// const on both: any number of shared borrows may overlap.
bool same(const std::string &a, const std::string &b) { return a == b; }

int main() {
  std::string s = std::string("abc");
  std::string t = std::string("def");
  append(s, t);  // ok: two different strings
  std::printf("%d\n", same(s, s));  // ok: neither can write
}
