// Rust needs a lifetime here: with two reference parameters it can't
// tell which one the result borrows from. Remove <'a> and the 'a marks
// to see error[E0106]: missing lifetime specifier.
fn before<'a>(s: &'a str, sep: &str) -> &'a str {
    match s.find(sep) {
        Some(i) => &s[..i],
        None => s,
    }
}

fn key(line: &str) -> &str {
    let sep = String::from("=");
    before(line, &sep) // fine: the result borrows only from line
}

fn dangles(line: &str) -> &str {
    let trimmed = line[1..].to_string();
    before(&trimmed, "=") // error: the result borrows from trimmed
}

fn main() {
    println!("{} {}", key("k=v"), dangles(" k=v"));
}
