# ADR-013: The steps of the taste map in Rust

2026-12-17 · Accepted.

**Problem.** Drawing the map for 50,000 people took more than three minutes with NumPy, which goes through nine million links several times at each step,
with a large table each time. Lino also wants to learn Rust on a real part of the app.

**Decision.** Only that loop is in Rust, called from Python with PyO3 and compiled by maturin. NumPy stays as a replacement and as a reference for the
tests: whether Vercel can compile Rust for a Python backend is not documented, and the site must not depend on it.

**Price.** The same calculation is written twice. The first build of the Docker image downloads about 3 GB of tools. A second language to keep up to date.

**Rejected.** C++: as fast, without the checks of the compiler on memory and between cores. Numba: less code, but a heavy dependency, and nothing
learned of another language. The whole backend in Rust: the rest waits for the database, not for the processor.
