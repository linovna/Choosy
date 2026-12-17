# ADR-013: The steps of the taste map in Rust

2026-12-17 · Accepted.

**Problem.** Drawing the map for 50,000 people took more than three minutes with NumPy, which goes through nine million links several times at each step,
with a large table each time. Lino also wants to learn Rust on a real part of the app.

**Decision.** Only that loop is in Rust, called from Python with PyO3 and compiled by maturin. The app does not start without it. Vercel compiles it
during the build, which its documentation does not promise for a Python backend: its image has Cargo, as tried on 2026-12-17, and the build takes one
more minute. It compiles outside of the folder of the app: the 160 MB of intermediate files would go online with it, beyond what Vercel allows.

**Price.** The first build of the Docker image downloads about 3 GB of tools, and the tests need the compiled module. If Vercel removed Cargo, builds
would fail and the version online would stay: the module would then have to be sent already compiled. A second language to keep up to date.

**Rejected.** Keeping the NumPy version where Rust is missing: up to 50 times slower, and each change to write twice. C++: as fast, without the checks of the compiler on memory and between cores. Numba: less code, but a heavy dependency, and nothing
learned of another language. The whole backend in Rust: the rest waits for the database, not for the processor.
