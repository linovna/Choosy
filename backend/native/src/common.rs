//! What everyone thinks of the tracks of an album: the loop of `app/services/common_ranking.py`, which explains the model
//! and gives the settings. It reads each opinion of everyone 60 times.

use numpy::{IntoPyArray, PyArray1, PyReadonlyArray1};
use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;

/// What the duels of a person say of a track: `value`, from the start, and how sure it is, as 1 / variance.
struct Opinion {
    track: usize,
    value: f64,
    said: f64,
}

pub struct Settings {
    pub sweeps: usize,
    /// How far apart the tracks are expected to be, and what a person thinks apart from the others: in points, then how
    /// many imaginary ones hold each figure.
    pub spread: f64,
    pub spread_weight: f64,
    pub personal: f64,
    pub personal_weight: f64,
    pub tail: f64,
}

/// The common rating of each track, its variance, and that of what people think apart.
pub struct Common {
    pub ratings: Vec<f64>,
    pub variances: Vec<f64>,
    pub personal: f64,
}

/// Each guess in turn, from the others: the level of every person, the tracks, then the two spreads.
fn agree(people: &[&[Opinion]], nb_tracks: usize, settings: &Settings) -> Common {
    let nb_opinions: usize = people.iter().map(|opinions| opinions.len()).sum();
    let (first_spread, first_personal) = (settings.spread.powi(2), settings.personal.powi(2));
    let mut common =
        Common { ratings: vec![0.0; nb_tracks], variances: vec![first_spread; nb_tracks], personal: first_personal };
    let mut spread = first_spread;
    for _ in 0..settings.sweeps {
        let personal = common.personal;
        let (mut weights, mut sums) = (vec![0.0; nb_tracks], vec![0.0; nb_tracks]);
        let mut apart = 0.0;
        for opinions in people {
            let weight_of = |opinion: &Opinion| 1.0 / (1.0 / opinion.said + personal);
            // Only gaps have a meaning: the level of a ranking is free, above all when it lacks some tracks.
            let (mut total, mut level) = (0.0, 0.0);
            for opinion in *opinions {
                let weight = weight_of(opinion);
                total += weight;
                level += weight * (opinion.value - common.ratings[opinion.track]);
            }
            level /= total;
            for opinion in *opinions {
                let weight = weight_of(opinion);
                let gap = opinion.value - level;
                weights[opinion.track] += weight;
                sums[opinion.track] += weight * gap;
                // What this person thinks apart, as far as their duels can tell it from an error.
                let leaning = personal * weight * (gap - common.ratings[opinion.track]);
                apart += leaning * leaning + personal * (1.0 - personal * weight);
            }
        }
        let mut spread_total = 0.0;
        for track in 0..nb_tracks {
            let rating = &mut common.ratings[track];
            let tail = (settings.tail + 1.0) / (settings.tail + rating.powi(2) / spread);
            let variance = 1.0 / (weights[track] + tail / spread);
            *rating = sums[track] * variance;
            common.variances[track] = variance;
            spread_total += tail * (rating.powi(2) + variance);
        }
        common.personal =
            (settings.personal_weight * first_personal + apart) / (settings.personal_weight + nb_opinions as f64);
        spread = (settings.spread_weight * first_spread + spread_total) / (settings.spread_weight + nb_tracks as f64);
    }
    common
}

type Answer<'py> = (Bound<'py, PyArray1<f64>>, Bound<'py, PyArray1<f64>>, f64);

/// `people`: whose each opinion is, those of a person one after the other. `tracks`: numbered from 0.
#[pyfunction]
#[pyo3(signature = (people, tracks, values, said, *, nb_tracks, sweeps, spread, spread_weight, personal, personal_weight, tail))]
#[allow(clippy::too_many_arguments)]
pub fn common_ratings<'py>(
    py: Python<'py>,
    people: PyReadonlyArray1<'py, i64>,
    tracks: PyReadonlyArray1<'py, i64>,
    values: PyReadonlyArray1<'py, f64>,
    said: PyReadonlyArray1<'py, f64>,
    nb_tracks: usize,
    sweeps: usize,
    spread: f64,
    spread_weight: f64,
    personal: f64,
    personal_weight: f64,
    tail: f64,
) -> PyResult<Answer<'py>> {
    let (people, tracks) = (people.as_slice()?, tracks.as_slice()?);
    let (values, said) = (values.as_slice()?, said.as_slice()?);
    let count = people.len();
    if tracks.len() != count || values.len() != count || said.len() != count {
        return Err(PyValueError::new_err("each opinion has a person, a track, a value and how sure it is"));
    }
    if tracks.iter().any(|&track| !(0..nb_tracks as i64).contains(&track)) {
        return Err(PyValueError::new_err("an opinion on a track that is not in the album"));
    }
    let opinions: Vec<Opinion> =
        (0..count).map(|i| Opinion { track: tracks[i] as usize, value: values[i], said: said[i] }).collect();
    let mut rest = opinions.as_slice();
    let mut each = Vec::new();
    for one in people.chunk_by(|a, b| a == b) {
        let (theirs, others) = rest.split_at(one.len());
        each.push(theirs);
        rest = others;
    }
    let settings = Settings { sweeps, spread, spread_weight, personal, personal_weight, tail };
    let common = py.detach(|| agree(&each, nb_tracks, &settings));
    Ok((common.ratings.into_pyarray(py), common.variances.into_pyarray(py), common.personal))
}
