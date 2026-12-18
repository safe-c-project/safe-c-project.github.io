#include <cstdio>
#include <span>
#include <vector>

struct Node { std::vector<Node> children; int value = 42; };

// Read-only views may overlap: nothing writes, so nothing frees.
int sum(std::span<const std::span<const Node>> views) {
  int total = 0;
  for (std::span<const Node> v : views)
    for (const Node &n : v) total += n.value;
  return total;
}

int main() {
  std::vector<Node> roots(1);
  roots[0].children.resize(1);
  std::vector<std::span<const Node>> views;
  views.push_back(std::span<const Node>(roots));
  // overlaps the first view, but read-only
  views.push_back(std::span<const Node>(roots[0].children));
  std::printf("%d\n", sum(views));
}
