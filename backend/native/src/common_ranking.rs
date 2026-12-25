//! The taste that explains best the rankings of many people, by turns: where each ranking stands, then each track, then
//! how much people differ.
//!
//! `app/services/common_ranking.py` explains the method and calls `agreed`.

use crate::ratings::Settings;
use numpy::{IntoPyArray, PyArray1, PyReadonlyArray1};
use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;

/// What one person says of a track: its place in the list, the rating from the start, and how sure it is (1 / variance).
type Measure = (usize, f64, f64);

/// The common rating of each track and its variance, then how much people differ, squared.
type Agreed = (Vec<(f64, f64)>, f64);

fn agree(people: &[&[Measure]], nb_tracks: usize, sweeps: usize, settings: &Settings) -> Agreed {
    let nb_measures = people.iter().map(|person| person.len()).sum();
    let (mut spread2, mut personal2) = (settings.spread.powi(2), settings.personal_spread.powi(2));
    let mut common = vec![(0.0, spread2); nb_tracks];
    for _ in 0..sweeps {
        let mut sums = vec![(0.0, 0.0); nb_tracks];
        let mut apart = 0.0;
        for person in people {
            let weight = |said: f64| 1.0 / (1.0 / said + personal2);
            // Only gaps have a meaning: the level of a ranking is free, above all when it lacks some tracks.
            let (mut total, mut level) = (0.0, 0.0);
            for &(track, value, said) in *person {
                total += weight(said);
                level += weight(said) * (value - common[track].0);
            }
            level /= total;
            for &(track, value, said) in *person {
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

type Tables<'py> = (Bound<'py, PyArray1<f64>>, Bound<'py, PyArray1<f64>>, f64);

/// What Python calls, with a table for each part of the measures: an album may have a hundred thousand of them.
/// `people` says whose each one is, those of a person one after the other.
#[pyfunction]
#[pyo3(signature = (people, tracks, values, said, nb_tracks, *, sweeps, settings))]
#[allow(clippy::too_many_arguments)]
pub fn agreed<'py>(
    py: Python<'py>,
    people: PyReadonlyArray1<'py, i64>,
    tracks: PyReadonlyArray1<'py, i64>,
    values: PyReadonlyArray1<'py, f64>,
    said: PyReadonlyArray1<'py, f64>,
    nb_tracks: usize,
    sweeps: usize,
    settings: Settings,
) -> PyResult<Tables<'py>> {
    let (people, tracks) = (people.as_slice()?, tracks.as_slice()?);
    let (values, said) = (values.as_slice()?, said.as_slice()?);
    if [tracks.len(), values.len(), said.len()] != [people.len(); 3] {
        return Err(PyValueError::new_err("each measure has a person, a track, a value and how sure it is"));
    }
    if tracks.iter().any(|&track| !(0..nb_tracks as i64).contains(&track)) {
        return Err(PyValueError::new_err("the rankings do not fit the tracks"));
    }
    let measures: Vec<Measure> = (0..people.len()).map(|i| (tracks[i] as usize, values[i], said[i])).collect();
    let mut rest = measures.as_slice();
    let mut rankings = Vec::new();
    for one in people.chunk_by(|a, b| a == b) {
        let (theirs, others) = rest.split_at(one.len());
        rankings.push(theirs);
        rest = others;
    }
    let (common, personal2) = py.detach(|| agree(&rankings, nb_tracks, sweeps, &settings));
    let (ratings, variances): (Vec<f64>, Vec<f64>) = common.into_iter().unzip();
    Ok((ratings.into_pyarray(py), variances.into_pyarray(py), personal2))
}
