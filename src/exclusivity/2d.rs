fn same(a: &mut String, b: &mut String) -> bool { a == b }

fn main() {
    let mut s = String::from("abc");
    println!("{}", same(&mut s, &mut s));
}
