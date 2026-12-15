fn main() {
    let mut x = [1, 2];
    let vs = vec![&mut x[..]];
    // A closure given to an iterator adaptor gets shared references,
    // and zip may hand it the same element twice.
    let same = vs.iter().zip(vs.iter()).all(|(a, b)| {
        a[0] = b[0]; // error: a is behind a & reference
        true
    });
    println!("{}", same);
}
