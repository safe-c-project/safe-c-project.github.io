fn copy_into(out: &mut String, inp: &str) { for c in inp.chars() { out.push(c); } }

fn main() {
    let mut s = String::from("abc");
    copy_into(&mut s, &s);
    println!("{}", s);
}
