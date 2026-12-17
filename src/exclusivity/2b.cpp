#include <cstdio>
#include <span>
#include <vector>

struct Node { std::vector<Node> children; int value = 42; };

// One argument, but views[1] points into memory views[0] can free.
void walk(std::span<std::span<Node>> views) {
  views[0][0].children.reserve(100);         // may free the buffer views[1] points into
  std::printf("%d\n", views[1][0].value);    // use after free
}

int main() {
  std::vector<Node> roots(1);
  roots[0].children.resize(1);
  std::vector<std::span<Node>> views;
  views.push_back(std::span<Node>(roots));
  views.push_back(std::span<Node>(roots[0].children));
  walk(views);
}
