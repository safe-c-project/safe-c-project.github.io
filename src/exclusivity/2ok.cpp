#include <cstdio>
#include <span>
#include <vector>

struct Node { std::vector<Node> children; int value = 42; };

// Read-only views may overlap: nothing can write through them, so nothing can free.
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
  views.push_back(std::span<const Node>(roots[0].children));   // overlaps, but read-only
  std::printf("%d\n", sum(views));
}
