#include <cstdio>
#include <string>
#include <string_view>

// The result borrows from s.
std::string_view first_word(const std::string &s) {
  return std::string_view(s).substr(0, s.find(' '));
}

int main() {
  std::string s = std::string("hello world");
  std::string_view w = first_word(s);   // ok: w borrows from s
  std::printf("%zu\n", w.size());       // ok: used while s is alive
  return 0;
}
