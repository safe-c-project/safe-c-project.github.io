#include <atomic>
#include <string>
#include <vector>

std::vector<std::string> names;  // error: any function could reallocate it
std::atomic<int> hits;           // ok: a write changes a number, never frees

void add(const std::string &n) {
  names.push_back(n);
  hits.fetch_add(1);
}

int main() {
  add(std::string("a"));
  return hits.load();
}
