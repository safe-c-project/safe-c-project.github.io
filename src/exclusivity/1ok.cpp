#include <atomic>
#include <string>

std::atomic<int> hits;                      // ok: a write changes the number, never frees memory
const std::string greeting = "hello";       // ok: a const global never changes

int visit() {
  hits.fetch_add(1);
  return static_cast<int>(greeting.size());  // reading a const global frees nothing
}

int main() {
  return visit();
}
