#include <cstdio>
#include <string>
#include <string_view>

struct [[clang::lifetime_params(key, val)]] Entry {
  [[clang::lifetime(key)]] std::string_view k;
  [[clang::lifetime(val)]] std::string_view v;
  Entry() = default;
  Entry(std::string_view k, std::string_view v) : k(k), v(v) {}
};

[[clang::lifetimes(key = a, val = b)]]
Entry make(const std::string &a, const std::string &b);

std::string_view value_of(const std::string &name) {
  std::string key = std::string("k:") + name;
  Entry e = make(key, name);
  return e.v;   // ok: v borrows from name, which the caller owns
}

std::string_view key_of(const std::string &name) {
  std::string key = std::string("k:") + name;
  Entry e = make(key, name);
  return e.k;   // error: k borrows from the local key
}
