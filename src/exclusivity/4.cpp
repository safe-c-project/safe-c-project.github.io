#include <string>
#include <string_view>

// No annotation: the result is a piece of s; sep is only searched for.
std::string_view before(const std::string &s, const std::string &sep) {
  return std::string_view(s).substr(0, s.find(sep));
}

std::string_view key(const std::string &line) {
  std::string sep = "=";
  return before(line, sep);  // fine: the result borrows only from line
}

std::string_view dangles(const std::string &line) {
  std::string trimmed = line.substr(1);
  return before(trimmed, "=");  // error: the result borrows from trimmed
}

int main() {
  std::string a = "k=v", b = " k=v";
  return key(a).size() + dangles(b).size();
}
