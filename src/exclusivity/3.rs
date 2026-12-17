fn main() {
    let mut v = vec![1, 2];
    let r = &mut v[0];
    v[1] = 7; // error: Rust ends r at any other use of v
    v.push(3);
    *r = 5;
    println!("{:?}", v);
}
