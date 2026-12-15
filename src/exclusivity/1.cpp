#include <vector>

int main() {
  std::vector<int> v = {1, 2};
  int &r = v[0];
  v[1] = 7;        // ok: writing an element can't move the buffer
  v.push_back(3);  // may move the buffer r points into
  r = 5;           // error: r is used after push_back
  return v[0];
}
