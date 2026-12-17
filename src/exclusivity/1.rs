use std::sync::atomic::{AtomicI32, Ordering};

static mut COUNTER: i32 = 0;
static HITS: AtomicI32 = AtomicI32::new(0);

fn main() {
    COUNTER += 1; // error: use of mutable static is unsafe
    HITS.fetch_add(1, Ordering::Relaxed); // fine
}
