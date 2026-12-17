# The part in Rust

The steps that draw the [map of tastes](../../docs/ranking/vectors.md#the-map), called from Python like any module:

```
taste_map.draw (Python)  →  choosy_native.moved  →  settle_down (src/lib.rs)  ⇄  Grid (src/grid.rs)
  who attracts whom          checks, converts         who close people attract     how everyone pushes
```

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
  pip install --force-reinstall --no-deps native/dist/*.whl && pytest tests/test_taste_model.py
  ```

The CI also runs `cargo fmt --check` and `cargo clippy`, the linter.

## Reading it without knowing Rust

- `Cargo.toml` is the `requirements.in`, `Cargo.lock` the `requirements.txt`. `pyo3` speaks with Python, `numpy` shares its tables, `rayon` splits the work between
  cores, `realfft` and `rustfft` are the Fourier transforms.
- `&spots` lends a value to read, `&mut spots` to change it. At any time there is one who changes, or several who read, never both. That is why `par_iter_mut`
  is safe: the compiler refuses two cores that could write in the same place.
- There is no exception: what can fail returns a `Result`, and `?` hands the error to the caller. PyO3 turns it into a Python exception.
- `Option` is the `None` of Python, except that one has to say what happens without a value before using it.
- Nothing frees the memory by hand, and no garbage collector runs: a value goes when the function that owns it ends.

## Change it

The settings stay in Python, which sends them. A test compares one step with the formula, everyone against everyone: it must hold whatever you change to go faster.
In the main folder, `docker compose up -d --build backend` puts the change in the app.
