#include <cstdio>
#include <string>

// Reads both, but the parameters say it may write.
size_t lengths(std::string &a, std::string &b) { return a.size() + b.size(); }

int main() {
  std::string s = std::string("abc");
  std::printf("%zu\n", lengths(s, s));
}
