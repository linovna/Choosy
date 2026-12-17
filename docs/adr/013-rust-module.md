# ADR-013: The steps of the taste map in Rust

2026-12-17 · Accepted.

**Problem.** Drawing the map for 50,000 people took more than three minutes with NumPy, which goes through nine million links several times at each step,
with a large table each time. Lino also wants to learn Rust on a real part of the app.

**Decision.** Only that loop is in Rust, called from Python with PyO3 and compiled by maturin. NumPy stays as a replacement and as a reference for the
tests. Vercel can compile and run the module too, which its documentation does not say: tried on 2026-12-17 in a separate project, its build image has
Cargo, the build takes one more minute, and on its two cores the steps for 1,500 people take 0.5 second instead of 10. The site does not use it yet.

**Price.** The same calculation is written twice. The first build of the Docker image downloads about 3 GB of tools. A second language to keep up to date.

**Rejected.** C++: as fast, without the checks of the compiler on memory and between cores. Numba: less code, but a heavy dependency, and nothing
learned of another language. The whole backend in Rust: the rest waits for the database, not for the processor.
