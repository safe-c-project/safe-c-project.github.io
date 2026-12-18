#include <list>
#include <vector>

int main() {
  std::list<int> l = {1, 2};
  int &first = l.front();
  // ok: a list never moves its elements
  l.push_back(3);
  first = 5;

  std::vector<int> v = {1, 2};
  // may move the buffer
  v.push_back(3);
  // ok: borrowed after push_back
  int &r = v[0];
  r = 6;
  return first + r;
}
