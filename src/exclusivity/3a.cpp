#include <vector>

void f(std::vector<int> &v) { for (int &x : v) if (x == 0) v.push_back(1); }

int main() {
  std::vector<int> v = {0, 2};
  f(v);
  return 0;
}
