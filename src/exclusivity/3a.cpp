#include <vector>
int main() {
  std::vector<int> v = {0, 1};
  for (int &x : v)
    if (x == 0)
      v.push_back(1);
}
