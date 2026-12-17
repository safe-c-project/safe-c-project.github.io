// pick without a lifetime: with two reference parameters Rust can't tell which
// one the result borrows from, so it refuses the signature.
fn pick(a: &str, _b: &str) -> &str {
    a
}

fn main() {
    println!("{}", pick("a", "b"));
}
