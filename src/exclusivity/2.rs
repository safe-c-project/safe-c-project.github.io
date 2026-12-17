fn f(x: &mut i32, vec: &mut Vec<i32>) {
    vec.push(*x);
    *x = 1;
}

fn main() {
    let mut vec = vec![1];
    f(&mut vec[0], &mut vec); // error: vec[0] overlaps vec
}
