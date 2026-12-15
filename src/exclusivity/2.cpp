#include <string>
#include <string_view>

// No annotation: the body returns a, so the result borrows only from a.
std::string_view pick(const std::string &a, const std::string &b) {
  return a;
}

std::string_view ok(const std::string &kept [[clang::lifetimebound]]) {
  std::string tmp = "tmp";
  return pick(kept, tmp);  // fine: the result borrows only from kept
}

std::string_view dangles(const std::string &kept [[clang::lifetimebound]]) {
  std::string tmp = "tmp";
  return pick(tmp, kept);  // error: the result borrows from tmp
}

int main() {
  std::string a = "a", b = "b";
  return ok(a).size() + dangles(b).size();
}
