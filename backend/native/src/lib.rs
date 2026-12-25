//! What Python imports as `choosy_native`: the slowest calculations of the app, one file each.

mod common;
mod grid;
mod neighbours;
mod ratings;
mod taste_map;

use pyo3::exceptions::PyRuntimeError;
use pyo3::prelude::*;

/// Measured on 16 cores: beyond 4, they spend more time waking each other up than working.
const MOST_CORES: usize = 4;

/// Whether each person has a range of their own, one after the other, up to the end.
fn ranges_fit(starts: &[i64], nb_people: usize, end: usize) -> bool {
    starts.len() == nb_people + 1
        && starts[0] == 0
        && starts.windows(2).all(|two| two[0] <= two[1])
        && starts[nb_people] as usize == end
}

/// The cores that share the work.
fn team() -> PyResult<rayon::ThreadPool> {
    let cores = std::thread::available_parallelism().map_or(1, |cores| cores.get().min(MOST_CORES));
    rayon::ThreadPoolBuilder::new()
        .num_threads(cores)
        .build()
        .map_err(|error| PyRuntimeError::new_err(error.to_string()))
}

#[pymodule]
fn choosy_native(module: &Bound<'_, PyModule>) -> PyResult<()> {
    module.add_function(wrap_pyfunction!(taste_map::moved, module)?)?;
    module.add_function(wrap_pyfunction!(neighbours::expected_link, module)?)?;
    module.add_function(wrap_pyfunction!(neighbours::neighbours, module)?)?;
    module.add_function(wrap_pyfunction!(ratings::refitted, module)?)?;
    module.add_function(wrap_pyfunction!(common::common_ratings, module)?)
}
