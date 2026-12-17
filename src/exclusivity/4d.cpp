#include <cstdio>
#include <string>
#include <string_view>
#include <vector>

// s is stored in out, so s must outlive out.
void keep(std::vector<std::string_view> &out,
          std::string_view s [[clang::lifetime_capture_by(out)]]) {
  out.push_back(s);
}

int main() {
  std::string kept = std::string("kept name");
  std::vector<std::string_view> names;
  keep(names, kept);                  // ok: kept outlives names
  {
    std::string tmp = std::string("temporary name");
    keep(names, tmp);                 // error: names outlives tmp
  }
  std::printf("%zu\n", names.size());
}
