#include <algorithm>
#include <span>
#include <vector>

// std::equal may hand cmp the same span twice.
bool cmp(std::span<int> a, std::span<int> b) {
  a[0] = b[0];
  return true;
}

int main() {
  int x[] = {1, 2};
  std::vector<std::span<int>> vs;
  vs.push_back(x);
  // error: cmp takes writable views; use std::span<const int>
  return std::equal(vs.begin(), vs.end(), vs.begin(), vs.end(), cmp);
}
