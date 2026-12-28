//! What Python imports as `choosy_native`: the slowest calculations of the app, one file each.

mod common_ranking;
mod compatibility;
mod divisions;
mod grid;
mod names;
mod neighbours;
mod ratings;
mod taste_map;
mod vectors;

use pyo3::prelude::*;

#[pymodule]
fn choosy_native(module: &Bound<'_, PyModule>) -> PyResult<()> {
    module.add_function(wrap_pyfunction!(neighbours::expected_link, module)?)?;
    module.add_function(wrap_pyfunction!(neighbours::neighbours, module)?)?;
    module.add_function(wrap_pyfunction!(compatibility::likenesses, module)?)?;
    module.add_function(wrap_pyfunction!(divisions::divided, module)?)?;
    module.add_function(wrap_pyfunction!(names::closenesses, module)?)?;
    module.add_function(wrap_pyfunction!(taste_map::moved, module)?)?;
    module.add_function(wrap_pyfunction!(vectors::solved, module)?)?;
    module.add_function(wrap_pyfunction!(ratings::refitted, module)?)?;
    module.add_function(wrap_pyfunction!(common_ranking::agreed, module)?)
}
