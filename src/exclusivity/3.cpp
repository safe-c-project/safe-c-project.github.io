#include <vector>

void f(int &x, std::vector<int> &vec) {
  vec.push_back(x);  // may move the buffer x points into
  x = 1;
}

int main() {
  std::vector<int> vec = {1};
  f(vec[0], vec);  // error: vec[0] overlaps vec
  return vec[0];
}
