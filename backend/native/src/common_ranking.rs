//! The taste that explains best the rankings of many people, by turns: where each ranking stands, then each track, then
//! how much people differ.
//!
//! `app/services/common_ranking.py` explains the method and calls `agreed`.

use crate::ratings::Settings;
use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;

/// What one person says of a track: its place in the list, the rating from the start, and how sure it is (1 / variance).
type Measure = (usize, f64, f64);

/// The common rating of each track and its variance, then how much people differ, squared.
type Agreed = (Vec<(f64, f64)>, f64);

fn agree(people: &[Vec<Measure>], nb_tracks: usize, sweeps: usize, settings: &Settings) -> Agreed {
    let nb_measures = people.iter().map(Vec::len).sum();
    let (mut spread2, mut personal2) = (settings.spread.powi(2), settings.personal_spread.powi(2));
    let mut common = vec![(0.0, spread2); nb_tracks];
    for _ in 0..sweeps {
        let mut sums = vec![(0.0, 0.0); nb_tracks];
        let mut apart = 0.0;
        for person in people {
            let weight = |said: f64| 1.0 / (1.0 / said + personal2);
            // Only gaps have a meaning: the level of a ranking is free, above all when it lacks some tracks.
            let (mut total, mut level) = (0.0, 0.0);
            for &(track, value, said) in person {
                total += weight(said);
                level += weight(said) * (value - common[track].0);
            }
            level /= total;
            for &(track, value, said) in person {
                let weight = weight(said);
                sums[track].0 += weight;
                sums[track].1 += weight * (value - level);
                // What this person thinks apart, as far as their duels can tell it from an error.
                let leaning = personal2 * weight * (value - level - common[track].0);
                apart += leaning.powi(2) + personal2 * (1.0 - personal2 * weight);
            }
        }
        let mut spread_total = 0.0;
        for ((rating, doubt2), (weight, sum)) in common.iter_mut().zip(sums) {
            let tail = settings.tail(*rating, spread2);
            *doubt2 = 1.0 / (weight + tail / spread2);
            *rating = sum * *doubt2;
            spread_total += tail * (rating.powi(2) + *doubt2);
        }
        personal2 = settings.personal2_of(apart, nb_measures);
        spread2 = settings.spread2_of(spread_total, nb_tracks);
    }
    (common, personal2)
}

/// What Python calls.
#[pyfunction]
#[pyo3(signature = (people, nb_tracks, *, sweeps, settings))]
pub fn agreed(
    py: Python<'_>,
    people: Vec<Vec<Measure>>,
    nb_tracks: usize,
    sweeps: usize,
    settings: Settings,
) -> PyResult<Agreed> {
    if people.iter().flatten().any(|&(track, ..)| track >= nb_tracks) {
        return Err(PyValueError::new_err("the rankings do not fit the tracks"));
    }
    Ok(py.detach(|| agree(&people, nb_tracks, sweeps, &settings)))
}
