//! How alike one person and many others are, from the music they share.
//!
//! `app/services/compatibility_service.py` explains the method and holds the settings. Its `compare` gives every detail
//! for the page of two people; here is only what a list of people shows, by the same formulas. A test compares both.

use crate::ratings::Rated;
use pyo3::prelude::*;
use pyo3::types::PyDict;
use std::collections::HashMap;
use std::f64::consts::PI;

/// The constants of the Python file, under the same names.
#[derive(FromPyObject)]
#[pyo3(from_item_all)]
pub struct Limits {
    min_tracks: usize,
    prior_tracks: f64,
    clear: f64,
}

/// The tracks of someone in one album or playlist, in their order: sums taken in another order would differ by a hair.
type Ranking = Vec<(i64, Rated)>;

/// Of someone on a track, in standard deviations of their ranking.
#[derive(Clone, Copy)]
struct Opinion {
    love: f64,
    doubt: f64,
}

/// What both think of the tracks of one album or playlist: what makes them alike, and what it teaches.
struct Shared {
    /// Its place in my list.
    place: usize,
    likeness: f64,
    weight: f64,
}

/// A track that both surely love, and how much. The smaller the doubt, the more this ranking is believed about it.
struct Loved {
    doubt: f64,
    both: f64,
}

/// The score, the track both love most, then where they agree least: which of my rankings, and its score.
type Likeness = (f64, Option<i64>, (usize, f64));

/// Turns ratings into opinions, by the spread of these tracks alone.
fn opinions(rated: &[&Rated]) -> Vec<Opinion> {
    let count = rated.len() as f64;
    let mean = rated.iter().map(|r| r.rating).sum::<f64>() / count;
    let variance = rated.iter().map(|r| (r.rating - mean).powi(2)).sum::<f64>() / (count - 1.0);
    // An opinion that few duels support is small, instead of looking strong.
    let spread = (variance + rated.iter().map(|r| r.doubt.powi(2)).sum::<f64>() / count).sqrt();
    rated.iter().map(|r| Opinion { love: (r.rating - mean) / spread, doubt: r.doubt / spread }).collect()
}

/// Chance that two people put two tracks in the same order, from the link between their tastes.
fn same_order(link: f64) -> f64 {
    0.5 + link.clamp(-1.0, 1.0).asin() / PI
}

/// None without enough in common.
fn alike(mine: &[HashMap<i64, Rated>], theirs: &[(usize, Ranking)], limits: &Limits) -> Option<Likeness> {
    let mut shared = Vec::new();
    let mut clearest: HashMap<i64, Loved> = HashMap::new();
    for (place, ranking) in theirs {
        let common: Vec<(i64, &Rated, &Rated)> =
            ranking.iter().filter_map(|(track, theirs)| Some((*track, mine[*place].get(track)?, theirs))).collect();
        if common.len() < limits.min_tracks {
            continue;
        }
        let my_opinions = opinions(&common.iter().map(|c| c.1).collect::<Vec<_>>());
        let their_opinions = opinions(&common.iter().map(|c| c.2).collect::<Vec<_>>());
        let (mut likeness, mut my_spread, mut their_spread) = (0.0, 0.0, 0.0);
        for ((&(track, ..), me), them) in common.iter().zip(&my_opinions).zip(&their_opinions) {
            likeness += me.love * them.love;
            my_spread += me.love.powi(2);
            their_spread += them.love.powi(2);
            let doubt = me.doubt + them.doubt;
            // A song in several rankings counts once, where the opinions are the clearest.
            if clearest.get(&track).is_none_or(|known| doubt < known.doubt) {
                let both = (me.love - me.doubt).min(them.love - them.doubt);
                clearest.insert(track, Loved { doubt, both });
            }
        }
        let freedom = (common.len() - 1) as f64;
        shared.push(Shared { place: *place, likeness, weight: my_spread * their_spread / freedom });
    }
    let weight: f64 = shared.iter().map(|s| s.weight).sum();
    if weight == 0.0 {
        return None;
    }
    let likeness: f64 = shared.iter().map(|s| s.likeness).sum();
    let link = (likeness / (weight + limits.prior_tracks)).clamp(-1.0, 1.0);
    // One album says little by itself: it starts from what all of them say.
    let score_of =
        |s: &Shared| same_order((s.likeness + limits.prior_tracks * link) / (s.weight + limits.prior_tracks));
    // The last one of those that are equal.
    let least =
        shared.iter().map(|s| (s.place, score_of(s))).reduce(|least, s| if s.1 <= least.1 { s } else { least })?;
    let loved = clearest
        .iter()
        .filter(|(_, loved)| loved.both >= limits.clear)
        .min_by(|a, b| b.1.both.total_cmp(&a.1.both).then(a.0.cmp(b.0)));
    Some((same_order(link), loved.map(|(&track, _)| track), least))
}

fn read(ranking: &Bound<'_, PyDict>) -> PyResult<Ranking> {
    ranking.iter().map(|(track, rated)| Ok((track.extract()?, rated.extract()?))).collect()
}

/// What Python calls. `people`: of each one, their rankings, with the place in `mine` of the one about the same music.
#[pyfunction]
#[pyo3(signature = (mine, people, *, limits))]
pub fn likenesses(
    py: Python<'_>,
    mine: Vec<Bound<'_, PyDict>>,
    people: Vec<Vec<(usize, Bound<'_, PyDict>)>>,
    limits: Limits,
) -> PyResult<Vec<Option<Likeness>>> {
    let mine: Vec<HashMap<_, _>> =
        mine.iter().map(|ranking| Ok(read(ranking)?.into_iter().collect())).collect::<PyResult<_>>()?;
    let mut rankings = Vec::with_capacity(people.len());
    for person in &people {
        let theirs = person.iter().map(|(place, ranking)| {
            if *place >= mine.len() {
                return Err(pyo3::exceptions::PyValueError::new_err(
                    "each ranking has one of mine to be compared with",
                ));
            }
            Ok((*place, read(ranking)?))
        });
        rankings.push(theirs.collect::<PyResult<Vec<_>>>()?);
    }
    Ok(py.detach(|| rankings.iter().map(|theirs| alike(&mine, theirs, &limits)).collect()))
}
