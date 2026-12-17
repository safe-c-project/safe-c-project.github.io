#include <atomic>

int counter;            // error: a mutable global is not allowed
std::atomic<int> hits;  // fine

int main() {
  counter++;
  hits++;
  return 0;
}
