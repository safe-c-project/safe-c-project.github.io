#include <atomic>
#include <string>

// ok: a write changes the number, never frees memory
std::atomic<int> hits;
// ok: a const global never changes
const std::string greeting = "hello";

int visit() {
  hits.fetch_add(1);
  return static_cast<int>(greeting.size());
}

int main() {
  return visit();
}
