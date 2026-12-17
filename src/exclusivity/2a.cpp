#include <string>

void copy_into(std::string &out, const std::string &in) { for (char c : in) out.push_back(c); }

int main() {
  std::string s = std::string("abc");
  copy_into(s, s);
  return 0;
}
