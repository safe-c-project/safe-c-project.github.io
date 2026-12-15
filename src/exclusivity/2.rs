// Rust needs a lifetime here: with two reference parameters it can't
// tell which one the result borrows from. Remove <'a> and the 'a marks
// to see error[E0106]: missing lifetime specifier.
fn pick<'a>(a: &'a str, _b: &str) -> &'a str {
    a
}

fn ok(kept: &str) -> &str {
    let tmp = String::from("tmp");
    pick(kept, &tmp) // fine: the result borrows only from kept
}

fn dangles(kept: &str) -> &str {
    let tmp = String::from("tmp");
    pick(&tmp, kept) // error: the result borrows from tmp
}

fn main() {
    println!("{} {}", ok("a"), dangles("b"));
}
