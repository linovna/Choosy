//! What Python imports as `choosy_native`: the slowest calculations of the app, one file each.

mod common_ranking;
mod grid;
mod neighbours;
mod ratings;
mod taste_map;

use pyo3::prelude::*;

#[pymodule]
fn choosy_native(module: &Bound<'_, PyModule>) -> PyResult<()> {
    module.add_function(wrap_pyfunction!(neighbours::expected_link, module)?)?;
    module.add_function(wrap_pyfunction!(neighbours::neighbours, module)?)?;
    module.add_function(wrap_pyfunction!(taste_map::moved, module)?)?;
    module.add_function(wrap_pyfunction!(ratings::refitted, module)?)?;
    module.add_function(wrap_pyfunction!(common_ranking::agreed, module)?)
}
