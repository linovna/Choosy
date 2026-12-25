//! Who is close to whom on the map of tastes, among everyone: `app/services/taste_map.py` explains the choices.
//!
//! Two people share a few tracks out of thousands. Those of one person are laid out in a table, where those of each other
//! person are looked up: one small table for each core, whatever the number of people.

use numpy::ndarray::{Array2, ArrayView2, Axis};
use numpy::{IntoPyArray, PyArray2, PyReadonlyArray1, PyReadonlyArray2};
use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;
use rayon::prelude::*;

use crate::taste_map::{ranges_fit, team};

/// What each person has: in which columns, and how much. Those of person `i` go from `starts[i]` to `starts[i + 1]`.
struct Lines<'a> {
    starts: &'a [i64],
    columns: &'a [i64],
    values: &'a [f32],
    width: usize,
}

impl<'a> Lines<'a> {
    fn new(lines: &'a LinesFromPython, nb_people: usize) -> PyResult<Self> {
        let (starts, columns, values) = (lines.0.as_slice()?, lines.1.as_slice()?, lines.2.as_slice()?);
        if !ranges_fit(starts, nb_people, columns.len()) || columns.len() != values.len() {
            return Err(PyValueError::new_err("the lines do not fit the people"));
        }
        if columns.iter().any(|&column| column < 0) {
            return Err(PyValueError::new_err("a column has no number"));
        }
        let width = columns.iter().max().map_or(0, |&last| last as usize + 1);
        Ok(Self { starts, columns, values, width })
    }

    fn of(&self, person: usize) -> impl Iterator<Item = (usize, f32)> + '_ {
        let line = self.starts[person] as usize..self.starts[person + 1] as usize;
        self.columns[line.clone()].iter().map(|&column| column as usize).zip(self.values[line].iter().copied())
    }

    /// Lays out a person in the table, or clears it with `keep` at 0.
    fn lay_out(&self, person: usize, table: &mut [f32], keep: f32) {
        for (column, value) in self.of(person) {
            table[column] = keep * value;
        }
    }

    /// The sum, over the columns both have, of the two values.
    fn product(&self, table: &[f32], other: usize) -> f32 {
        self.of(other).map(|(column, value)| table[column] * value).sum()
    }
}

/// To compare what two people think of the music both ranked: the likeness and the weight of
/// `compatibility_service.SharedRanking`, over all they share.
struct Shared<'a> {
    loves: Lines<'a>,
    spreads: Lines<'a>,
}

type Tables = (Vec<f32>, Vec<f32>);

impl Shared<'_> {
    fn tables(&self) -> Tables {
        (vec![0.0; self.loves.width], vec![0.0; self.spreads.width])
    }

    /// Of one person with each of these others.
    fn between(&self, person: usize, others: &[usize], tables: &mut Tables) -> Vec<(f32, f32)> {
        self.loves.lay_out(person, &mut tables.0, 1.0);
        self.spreads.lay_out(person, &mut tables.1, 1.0);
        let found =
            others.iter().map(|&o| (self.loves.product(&tables.0, o), self.spreads.product(&tables.1, o))).collect();
        self.loves.lay_out(person, &mut tables.0, 0.0);
        self.spreads.lay_out(person, &mut tables.1, 0.0);
        found
    }
}

type LinesFromPython<'py> = (PyReadonlyArray1<'py, i64>, PyReadonlyArray1<'py, i64>, PyReadonlyArray1<'py, f32>);

/// The line from how close two vectors are to the link between the opinions, among the first people: its height and its
/// slope. None when too few of them share some music. `close`: of each of them with each other.
#[pyfunction]
pub fn expected_link<'py>(
    py: Python<'py>,
    close: PyReadonlyArray2<'py, f32>,
    loves: LinesFromPython<'py>,
    spreads: LinesFromPython<'py>,
    least_pairs: usize,
) -> PyResult<Option<(f64, f64)>> {
    let close = close.as_array();
    let count = close.nrows();
    let nb_people = loves.0.len()?.saturating_sub(1);
    let shared = Shared { loves: Lines::new(&loves, nb_people)?, spreads: Lines::new(&spreads, nb_people)? };
    if close.ncols() != count || count > nb_people {
        return Err(PyValueError::new_err("the closeness does not fit the people"));
    }
    let everyone: Vec<usize> = (0..count).collect();
    let team = team()?;
    // Of the pairs: how many, their weight, then the weighted sums of x, y, x², xy.
    let of_each: Vec<[f64; 6]> = py.detach(|| {
        team.install(|| {
            let sums = |tables: &mut Tables, person: usize| {
                let mut sums = [0.0; 6];
                for (other, (likeness, weight)) in shared.between(person, &everyone, tables).into_iter().enumerate() {
                    if weight > 0.0 && other != person {
                        let (x, w) = (f64::from(close[[person, other]]), f64::from(weight));
                        let y = f64::from(likeness) / w;
                        for (sum, value) in sums.iter_mut().zip([1.0, w, w * x, w * y, w * x * x, w * x * y]) {
                            *sum += value;
                        }
                    }
                }
                sums
            };
            everyone.par_iter().map_init(|| shared.tables(), |tables, &person| sums(tables, person)).collect()
        })
    });
    // In order, for the same people to always make the same map, however many cores there are.
    let mut total = [0.0; 6];
    for sums in of_each {
        for (sum, value) in total.iter_mut().zip(sums) {
            *sum += value;
        }
    }
    let [pairs, weight, x, y, xx, xy] = total;
    if pairs < least_pairs as f64 {
        return Ok(None);
    }
    let (x, y) = (x / weight, y / weight);
    let slope = (xy / weight - x * y) / (xx / weight - x * x).max(1e-9);
    // Never against the vectors, nor so steep that they would all say the same.
    let slope = slope.clamp(0.2, 1.0);
    Ok(Some((y - slope * x, slope)))
}

struct Search {
    base: f32,
    slope: f32,
    candidates: usize,
    kept: usize,
    neighbours: f64,
    vector_tracks: f32,
}

type Neighbours<'py> = (Bound<'py, PyArray2<i64>>, Bound<'py, PyArray2<f32>>);

/// Of each person from `first` on, their closest neighbours, and the part of each in the attraction they feel.
/// `close`: of the vectors of these people, one line each, with everyone.
#[pyfunction]
#[pyo3(signature = (close, first, loves, spreads, *, base, slope, candidates, kept, neighbours, vector_tracks))]
#[allow(clippy::too_many_arguments)]
pub fn neighbours<'py>(
    py: Python<'py>,
    close: PyReadonlyArray2<'py, f32>,
    first: usize,
    loves: LinesFromPython<'py>,
    spreads: LinesFromPython<'py>,
    base: f32,
    slope: f32,
    candidates: usize,
    kept: usize,
    neighbours: f64,
    vector_tracks: f32,
) -> PyResult<Neighbours<'py>> {
    let close: ArrayView2<f32> = close.as_array();
    let (count, nb_people) = close.dim();
    let shared = Shared { loves: Lines::new(&loves, nb_people)?, spreads: Lines::new(&spreads, nb_people)? };
    if first + count > nb_people || !(1..=candidates).contains(&kept) || candidates >= nb_people {
        return Err(PyValueError::new_err("the search does not fit the people"));
    }
    let search = Search { base, slope, candidates, kept, neighbours, vector_tracks };
    let team = team()?;
    let found: Vec<Vec<(usize, f32)>> = py.detach(|| {
        team.install(|| {
            (0..count)
                .into_par_iter()
                .map_init(
                    || shared.tables(),
                    |tables, line| {
                        let near =
                            closest(close.index_axis(Axis(0), line).iter().copied(), first + line, search.candidates);
                        around(&shared, first + line, &near, &search, tables)
                    },
                )
                .collect()
        })
    });
    let (others, shares): (Vec<i64>, Vec<f32>) = found.into_iter().flatten().map(|(o, s)| (o as i64, s)).unzip();
    let table = "as many neighbours for each";
    Ok((
        Array2::from_shape_vec((count, kept), others).expect(table).into_pyarray(py),
        Array2::from_shape_vec((count, kept), shares).expect(table).into_pyarray(py),
    ))
}

/// The closest people but oneself, in no order. Only what beats the worst of the best so far is looked at twice.
fn closest(line: impl Iterator<Item = f32>, me: usize, count: usize) -> Vec<(usize, f32)> {
    let mut best: Vec<(usize, f32)> = Vec::with_capacity(4 * count);
    let mut least = f32::NEG_INFINITY;
    for (other, close) in line.enumerate() {
        if close > least && other != me {
            best.push((other, close));
            if best.len() == 4 * count {
                least = keep_largest(&mut best, count);
            }
        }
    }
    keep_largest(&mut best, count);
    best
}

/// Gives the smallest of those kept.
fn keep_largest(found: &mut Vec<(usize, f32)>, count: usize) -> f32 {
    if found.len() > count {
        found.select_nth_unstable_by(count - 1, |a, b| b.1.total_cmp(&a.1).then(a.0.cmp(&b.0)));
        found.truncate(count);
    }
    found.last().map_or(f32::NEG_INFINITY, |last| last.1)
}

/// Among those whose vectors are close, those who agree most on the music they share: `compatibility_service.compare`,
/// which starts from what the vectors expect instead of from no link at all.
fn around(
    shared: &Shared,
    person: usize,
    near: &[(usize, f32)],
    search: &Search,
    tables: &mut Tables,
) -> Vec<(usize, f32)> {
    let others: Vec<usize> = near.iter().map(|&(other, _)| other).collect();
    let mut links: Vec<(usize, f32)> = near
        .iter()
        .zip(shared.between(person, &others, tables))
        .map(|(&(other, close), (likeness, weight))| {
            let expected = (search.base + search.slope * close).clamp(-0.95, 0.95);
            (other, (likeness + search.vector_tracks * expected) / (weight + search.vector_tracks))
        })
        .collect();
    keep_largest(&mut links, search.kept);
    links.sort_unstable_by_key(|&(other, _)| other);
    let far: Vec<f64> = links.iter().map(|&(_, link)| 1.0 - f64::from(link)).collect();
    links.iter().zip(shares(&far, search.neighbours)).map(|(&(other, _), share)| (other, share as f32)).collect()
}

/// Of the attraction of a person, the part of each neighbour.
fn shares(far: &[f64], neighbours: f64) -> Vec<f64> {
    let wanted = neighbours.min((far.len() as f64 / 3.0).max(2.0)).ln();
    let nearest = far.iter().copied().fold(f64::INFINITY, f64::min);
    // How far a person looks, found by halving: someone in a crowd looks close by, someone isolated far away.
    let (mut low, mut high) = (1e-4_f64, 1e6_f64);
    let mut shares = vec![0.0; far.len()];
    for _ in 0..40 {
        let reach = (low * high).sqrt();
        for (share, value) in shares.iter_mut().zip(far) {
            *share = (-(value - nearest) * reach).exp();
        }
        let total: f64 = shares.iter().sum();
        shares.iter_mut().for_each(|share| *share /= total);
        let entropy: f64 = -shares.iter().map(|share| share * share.max(1e-300).ln()).sum::<f64>();
        if entropy > wanted {
            low = reach;
        } else {
            high = reach;
        }
    }
    shares
}
