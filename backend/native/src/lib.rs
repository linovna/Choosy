//! What reads the opinions of everyone many times over: `common` for the ranking of an album, `neighbours` for who is close
//! to whom on the map of tastes, and here, moving everyone on it, step after step, until the map settles.
//!
//! `app/services/taste_map.py` explains the method, chooses the settings and calls `moved`. This loop is here because it
//! reads millions of links at each step: once each, without large tables in between, and a few cores share the work.

mod common;
mod grid;
mod neighbours;

use grid::Grid;
use numpy::ndarray::Array2;
use numpy::{IntoPyArray, PyArray2, PyReadonlyArray1, PyReadonlyArray2};
use pyo3::exceptions::{PyRuntimeError, PyValueError};
use pyo3::prelude::*;
use rayon::prelude::*;

/// Measured on 16 cores: beyond 4, they spend more time waking each other up than working.
const MOST_CORES: usize = 4;

/// A place on the map, or a move: down, then across.
pub type Spot = [f64; 2];

/// Who attracts whom. The links of person `i` are those from `starts[i]` to `starts[i + 1]`.
pub struct Pull<'a> {
    pub starts: &'a [i64],
    pub others: &'a [i64],
    pub shares: &'a [f32],
}

pub struct Settings {
    pub steps: usize,
    pub early_steps: usize,
    pub early_pull: f64,
    pub cell: f64,
}

/// What each person remembers from a step to the next.
#[derive(Clone)]
struct Motion {
    speed: Spot,
    gain: Spot,
}

/// At each step, everyone goes a little towards the people close to them, and away from all the others.
pub fn settle_down(mut spots: Vec<Spot>, pull: &Pull, settings: &Settings) -> Vec<Spot> {
    let count = spots.len() as f64;
    let rate = (count / settings.early_pull).max(10.0);
    let mut motions = vec![Motion { speed: [0.0; 2], gain: [1.0; 2] }; spots.len()];
    let mut grid: Option<Grid> = None;
    for step in 0..settings.steps {
        let early = step < settings.early_steps;
        let (strength, inertia) = if early { (settings.early_pull, 0.5) } else { (1.0, 0.8) };
        if !grid.as_ref().is_some_and(|grid| grid.fits(&spots)) {
            grid = Some(Grid::around(&spots, settings.cell));
        }
        let pushes = grid.as_ref().expect("made just above").push(&spots);
        // Each person only writes their own motion and reads the places, which do not change meanwhile: the compiler
        // checks it, so the cores can share the work without ever waiting for each other.
        motions.par_iter_mut().enumerate().for_each(|(person, motion)| {
            let together = pull.on(person, &spots);
            for axis in 0..2 {
                let slope = 4.0 * (strength * together[axis] - pushes[person][axis]);
                let same_way = sign(slope) == sign(motion.speed[axis]);
                let gain = motion.gain[axis];
                motion.gain[axis] = if same_way { (gain * 0.8).max(0.01) } else { gain + 0.2 };
                // A single step never throws anyone across the map.
                motion.speed[axis] = (inertia * motion.speed[axis] - rate * motion.gain[axis] * slope).clamp(-5.0, 5.0);
            }
        });
        let mut middle = [0.0; 2];
        for (spot, motion) in spots.iter_mut().zip(&motions) {
            for axis in 0..2 {
                spot[axis] += motion.speed[axis];
                middle[axis] += spot[axis] / count;
            }
        }
        for spot in &mut spots {
            for axis in 0..2 {
                spot[axis] -= middle[axis];
            }
        }
    }
    spots
}

impl Pull<'_> {
    /// How close people attract one person.
    fn on(&self, person: usize, spots: &[Spot]) -> Spot {
        let links = self.starts[person] as usize..self.starts[person + 1] as usize;
        let here = spots[person];
        let mut total = [0.0; 2];
        for (&other, &share) in self.others[links.clone()].iter().zip(&self.shares[links]) {
            let there = spots[other as usize];
            let gap = [here[0] - there[0], here[1] - there[1]];
            let near = f64::from(share) / (1.0 + gap[0] * gap[0] + gap[1] * gap[1]);
            total[0] += near * gap[0];
            total[1] += near * gap[1];
        }
        total
    }
}

/// 0 has no sign, while `f64::signum` gives it one.
fn sign(value: f64) -> i8 {
    i8::from(value > 0.0) - i8::from(value < 0.0)
}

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

/// What Python calls. It checks what comes from there, so that a mistake is an exception and not a crash.
#[pyfunction]
#[pyo3(signature = (spots, starts, others, shares, *, steps, early_steps, early_pull, cell))]
#[allow(clippy::too_many_arguments)]
fn moved<'py>(
    py: Python<'py>,
    spots: PyReadonlyArray2<'py, f64>,
    starts: PyReadonlyArray1<'py, i64>,
    others: PyReadonlyArray1<'py, i64>,
    shares: PyReadonlyArray1<'py, f32>,
    steps: usize,
    early_steps: usize,
    early_pull: f64,
    cell: f64,
) -> PyResult<Bound<'py, PyArray2<f64>>> {
    let table = spots.as_array();
    if table.ncols() != 2 {
        return Err(PyValueError::new_err("a place has two numbers"));
    }
    let places: Vec<Spot> = table.rows().into_iter().map(|row| [row[0], row[1]]).collect();
    let count = places.len();
    let pull = Pull { starts: starts.as_slice()?, others: others.as_slice()?, shares: shares.as_slice()? };
    let in_order = ranges_fit(pull.starts, count, pull.others.len())
        && pull.others.len() == pull.shares.len()
        && pull.others.iter().all(|&other| (0..count as i64).contains(&other));
    if count == 0 || !in_order {
        return Err(PyValueError::new_err("the links do not fit the people"));
    }
    let settings = Settings { steps, early_steps, early_pull, cell };
    let team = team()?;
    // Python can do something else meanwhile.
    let settled = py.detach(|| team.install(|| settle_down(places, &pull, &settings)));
    let flat: Vec<f64> = settled.into_iter().flatten().collect();
    Ok(Array2::from_shape_vec((count, 2), flat).expect("two numbers each").into_pyarray(py))
}

#[pymodule]
fn choosy_native(module: &Bound<'_, PyModule>) -> PyResult<()> {
    module.add_function(wrap_pyfunction!(moved, module)?)?;
    module.add_function(wrap_pyfunction!(neighbours::expected_link, module)?)?;
    module.add_function(wrap_pyfunction!(neighbours::neighbours, module)?)?;
    module.add_function(wrap_pyfunction!(common::common_ratings, module)?)
}
