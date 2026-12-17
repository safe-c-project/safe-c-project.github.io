#include <stdlib.h>

struct Buf { int *_Owned _Nullable data; };

// Replaces b's buffer, then reads x: if x points into the old buffer, that read is a use after free.
void grow(struct Buf *b, int *x) {
  free(_Take(b->data));
  b->data = malloc(2 * sizeof(int));
  if (b->data) b->data[0] = *x;
}

int main(void) {
  struct Buf buf = { malloc(sizeof(int)) };
  struct Buf *b = &buf;
  if (b->data) grow(b, b->data);
  free(_Take(buf.data));
  return 0;
}
