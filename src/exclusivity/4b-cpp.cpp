#include <cstdio>
#include <string>
#include <string_view>

std::string_view trim(std::string_view s) { return s.substr(1); }

int main() {
  std::string_view t = trim(std::string("  hi"));
  std::printf("%zu\n", t.size());
  return 0;
}
