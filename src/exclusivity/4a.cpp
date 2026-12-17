#include <string>
#include <string_view>

std::string_view greeting() { std::string g = std::string("hi"); return g; }

int main() {
  return greeting().size();
}
