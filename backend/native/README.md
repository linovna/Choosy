# The part in Rust

The steps that draw the [map of tastes](../../docs/ranking/vectors.md#the-map), called from Python like any module:

```
taste_map.draw (Python)  →  choosy_native.moved  →  settle_down (src/lib.rs)  ⇄  Grid (src/grid.rs)
  who attracts whom          checks, converts         who close people attract     how everyone pushes
```

## Compile it

With Docker, nothing to install: `docker compose build backend` in the main folder. To run the tests outside of Docker, from `backend/`:

```bash
docker run --rm -v "$PWD/native:/io" ghcr.io/pyo3/maturin build --release -o dist
pip install --force-reinstall --no-deps native/dist/*.whl
pytest tests/test_taste_model.py
```

With Rust installed ([rustup](https://rustup.rs)), `pip install ./native` does both. The CI also runs `cargo fmt --check` and `cargo clippy`, the linter.

## Reading it without knowing Rust

- `Cargo.toml` is the `requirements.in`, `Cargo.lock` the `requirements.txt`. `pyo3` speaks with Python, `numpy` shares its tables, `rayon` splits the work between
  cores, `realfft` and `rustfft` are the Fourier transforms.
- `&spots` lends a value to read, `&mut spots` to change it. At any time there is one who changes, or several who read, never both. That is why `par_iter_mut`
  is safe: the compiler refuses two cores that could write in the same place.
- There is no exception: what can fail returns a `Result`, and `?` hands the error to the caller. PyO3 turns it into a Python exception.
- `Option` is the `None` of Python, except that one has to say what happens without a value before using it.
- Nothing frees the memory by hand, and no garbage collector runs: a value goes when the function that owns it ends.

## Change it

`_moved` in `taste_map.py` does the same calculation with NumPy. Change both: a test compares them. The settings stay in Python, which sends them.
