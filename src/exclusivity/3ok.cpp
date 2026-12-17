#include <vector>

int main() {
  std::vector<int> v = {1, 2};
  int &r = v[0];
  v[1] = 7;        // ok: writing another element frees nothing
  r = 5;           // ok: r still points into the same buffer
  v.push_back(3);  // may move the buffer, so r ends here
  int &r2 = v[0];  // ok: after push_back, borrow again
  r2 = 6;
  return v[0];
}
