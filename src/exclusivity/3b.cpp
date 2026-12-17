#include <cstdio>
#include <string>
#include <string_view>

int main() {
  std::string s = std::string("hello");
  std::string_view first = s;
  s += " world, long enough to reallocate";
  std::printf("%zu\n", first.size());
  return 0;
}
