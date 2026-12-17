#include <string>
#include <vector>

std::vector<std::string> names;
void add(const std::string &n) { names.push_back(n); }

int main() {
  add(std::string("a"));
  return 0;
}
