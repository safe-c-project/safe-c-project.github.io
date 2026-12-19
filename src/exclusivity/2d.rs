fn lengths(a: &mut String, b: &mut String) -> usize { a.len() + b.len() }

fn main() {
    let mut s = String::from("abc");
    println!("{}", lengths(&mut s, &mut s));
}
