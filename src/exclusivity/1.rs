use std::sync::atomic::{AtomicI32, Ordering};

static mut NAMES: Vec<String> = Vec::new();
static HITS: AtomicI32 = AtomicI32::new(0);

fn add(n: &str) {
    NAMES.push(n.to_string()); // error: use of mutable static is unsafe
    HITS.fetch_add(1, Ordering::Relaxed);
}

fn main() {
    add("a");
    println!("{}", HITS.load(Ordering::Relaxed));
}
