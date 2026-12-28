//! Who prefers which of two songs, for each pair of a ranking: `app/services/division_service.py` calls `divided`, and
//! chooses among what it finds.

use crate::ratings::Rated;
use pyo3::prelude::*;
use pyo3::types::PyDict;

/// Two songs, as places in the list, those who prefer the first and the second, then how far apart both are for me.
type Divided = (usize, usize, Vec<usize>, Vec<usize>, f64);

/// How far the first is above the second, compared with what their doubts could explain: 1 or less says nothing.
fn gap(a: &Rated, b: &Rated) -> f64 {
    (a.rating - b.rating) / a.doubt.hypot(b.doubt)
}

fn find(mine: &[Rated], people: &[Vec<Option<Rated>>], settled_from: f64) -> Vec<Divided> {
    let mut found = Vec::new();
    for first in 0..mine.len() {
        for second in first + 1..mine.len() {
            let hesitation = gap(&mine[first], &mine[second]).abs();
            if hesitation > settled_from {
                continue;
            }
            let (mut for_first, mut for_second) = (Vec::new(), Vec::new());
            for (person, ratings) in people.iter().enumerate() {
                if let (Some(a), Some(b)) = (&ratings[first], &ratings[second]) {
                    let gap = gap(a, b);
                    if gap > 1.0 {
                        for_first.push(person);
                    } else if gap < -1.0 {
                        for_second.push(person);
                    }
                }
            }
            if !for_first.is_empty() && !for_second.is_empty() {
                found.push((first, second, for_first, for_second, hesitation));
            }
        }
    }
    found
}

/// What Python calls, with my ratings and those of each person, by track. `tracks`: those to look at, all in mine.
#[pyfunction]
#[pyo3(signature = (tracks, mine, people, *, settled_from))]
pub fn divided(
    py: Python<'_>,
    tracks: Vec<i64>,
    mine: &Bound<'_, PyDict>,
    people: Vec<Bound<'_, PyDict>>,
    settled_from: f64,
) -> PyResult<Vec<Divided>> {
    let read = |ratings: &Bound<'_, PyDict>| -> PyResult<Vec<Option<Rated>>> {
        tracks.iter().map(|track| ratings.get_item(track)?.map(|rated| rated.extract()).transpose()).collect()
    };
    let missing = || pyo3::exceptions::PyValueError::new_err("a track is not in my ranking");
    let mine: Vec<Rated> = read(mine)?.into_iter().collect::<Option<_>>().ok_or_else(missing)?;
    let people: Vec<_> = people.iter().map(read).collect::<PyResult<_>>()?;
    Ok(py.detach(|| find(&mine, &people, settled_from)))
}
