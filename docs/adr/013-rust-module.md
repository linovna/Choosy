# ADR-013: The slowest calculations in Rust

2026-12-17 · Accepted. Extended to the ratings on 2026-12-23, to the neighbours on 2026-12-25, to the vectors,
the scores of a list of people, the dividing duel and the search of names on 2026-12-29.

**Problem.** Drawing the map for 50,000 people took more than three minutes with NumPy, which goes through nine million links several times at each step,
with a large table each time. In a shared ranking, every answer fits all the ratings again while the playlist is locked: 0.4 s for 1,000 tracks,
in Python loops that NumPy cannot replace, each step depending on the one before. Lino also wants to learn Rust on a real part of the app.

**Decision.** Eight loops are in Rust: the steps of the map, who is close to whom on it, the vectors it is drawn from, the fit of the ratings, the common ranking
of an album, how alike many people are, which duel divides them, which names answer a search. What goes there
is a calculation that grows with the number of people or of duels, once it is measured as slow. What waits for the database gets a better request or [a stored figure](016-stored-figures.md) instead. They are called from Python with
PyO3 and compiled by maturin. What is fast enough, or mostly rules, stays in Python: choosing the next duel and the finalists, ties, the details of the compatibility of two people. The app
does not start without them. Vercel compiles them during the build, which its documentation does not promise for a Python backend: its image has Cargo, as
tried on 2026-12-17, and the build takes one more minute. It compiles outside of the folder of the app: the 160 MB of intermediate files would go online with it, beyond what Vercel allows.

**Price.** The first build of the Docker image downloads about 3 GB of tools, and the tests need the compiled module. If Vercel removed Cargo, builds
would fail and the version online would stay: the module would then have to be sent already compiled. A second language to keep up to date.

**Rejected.** Keeping the Python version where Rust is missing: up to 50 times slower, and each change to write twice. C++: as fast, without the checks of the compiler on memory and between cores. Numba: less code, but a heavy dependency, and nothing
learned of another language. The whole backend in Rust: the rest waits for the database, not for the processor.
