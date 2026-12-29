# The part in Rust

The slowest calculations, called from Python like any module. [What each one gains](../../docs/ranking/building.md#the-shipped-code-in-rust),
and [why these ones](../../docs/adr/013-rust-module.md).

| In Python | Calls | In Rust |
|---|---|---|
| `rating_service.refit`, `refit_pair` | `refitted` | `Fit`, in `src/ratings.rs`: the ratings, from the duels |
| `common_ranking.common_ranking` | `agreed` | `agree`, in `src/common_ranking.rs`: what everyone thinks of an album |
| `taste_model.learn`, `place` | `solved` | `src/vectors.rs`: the vector of each person and each track |
| `compatibility_service.compare_all` | `likenesses` | `alike`, in `src/compatibility.rs`: how alike one person and many others are. `compare`, in Python, has the same formulas with every detail: change both, a test compares them |
| `division_service.divisions` | `divided` | `find`, in `src/divisions.rs`: who prefers which of two songs, for each pair |
| `names.closenesses` | the same name | `src/names.rs`: which names answer what is typed |
| `taste_map.expected_link`, `neighbours` | the same names | `src/neighbours.rs`: who is close to whom, one person at a time, without a table of everyone against everyone |
| `taste_map.draw` | `moved` | `settle_down`, in `src/taste_map.rs`, and `Grid`, in `src/grid.rs`: the [map of tastes](../../docs/ranking/vectors.md#the-map) |

Each function that Python calls is at the end of its file: it checks and converts what it receives, then lets the calculation run. Start with
`common_ranking.rs`, the shortest one.

## Install it

The app needs it. Docker and Vercel compile it by themselves. Outside of them, to run the tests, from `backend/`:

- with Rust ([rustup](https://rustup.rs)): `pip install ./native`;
- without Rust, when it did not change: take the one of the running container;

  ```bash
  docker cp choosy-backend:/wheels/. native/dist && pip install --force-reinstall --no-deps native/dist/*.whl
  ```
- without Rust, after a change: compile it in a container.

  ```bash
  docker run --rm -v "$PWD/native:/io" ghcr.io/pyo3/maturin build --release --locked -o dist
  pip install --force-reinstall --no-deps native/dist/*.whl && pytest
  ```

The CI also runs `cargo fmt --check` and `cargo clippy`, the linter.

## Reading it without knowing Rust

- `Cargo.toml` is the `requirements.in`, `Cargo.lock` the `requirements.txt`. `pyo3` speaks with Python, `numpy` shares its tables, `rayon` splits the work between
  cores, `realfft` and `rustfft` are the Fourier transforms.
- `&spots` lends a value to read, `&mut spots` to change it. At any time there is one who changes, or several who read, never both. That is why `par_iter_mut`
  is safe: the compiler refuses two cores that could write in the same place.
- `Vec` is a list whose values are all of the same type, side by side in memory. Rust receives no id: a track is its place in the
  list, and Python keeps the dictionary from one to the other.
- `#[derive(FromPyObject)]` writes the code that reads a Python object, or a dictionary, into a `struct`.
- There is no exception: what can fail returns a `Result`, and `?` hands the error to the caller. PyO3 turns it into a Python exception.
- `Option` is the `None` of Python, except that one has to say what happens without a value before using it.
- Nothing frees the memory by hand, and no garbage collector runs: a value goes when the function that owns it ends.

## Change it

The settings stay in Python, which sends them: `SETTINGS` in `rating_service.py`, whose names are those of the `struct`. The tests stay in Python too, and must
hold whatever you change to go faster: `test_rating.py`, `test_common_ranking.py`, `test_compatibility.py`, `test_home.py`, `test_social.py`, and `test_taste_model.py`, which compares one step of the map with the
formula, everyone against everyone.
In the main folder, `docker compose up -d --build backend` puts the change in the app.
