#include <cstdio>
#include <string>

// Only reads both, but the parameters say it may write.
bool same(std::string &a, std::string &b) { return a == b; }

int main() {
  std::string s = std::string("abc");
  std::printf("%d\n", same(s, s));
}
