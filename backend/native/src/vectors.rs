//! The vector of each person, or of each track, when the other side is known: one small system of equations each.
//!
//! `app/services/taste_model.py` explains the method, holds the settings and calls `solved`, in turn for the people and
//! for the tracks.

use numpy::ndarray::Array2;
use numpy::{IntoPyArray, PyArray2, PyReadonlyArray1, PyReadonlyArray2, PyUntypedArrayMethods};
use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;
use rayon::prelude::*;

/// How many vectors are read together: as many as the processor holds without going back to the memory.
const TOGETHER: usize = 8;

/// Its length K is known when compiling, so that the loops are unrolled.
type Vector<const K: usize> = [f32; K];
type Square<const K: usize> = [Vector<K>; K];

/// The constants of the Python file, under the same names.
#[derive(FromPyObject)]
#[pyo3(from_item_all)]
pub struct Weights {
    known: f32,
    unknown_weight: f32,
    caution: f32,
}

/// Adds to `left` the product of each vector with itself. Below the diagonal, only some blocks are filled: the table
/// is symmetrical, and `solve` reads what is above.
fn add_squares<const K: usize>(left: &mut Square<K>, vectors: &[&Vector<K>], weight: f32) {
    for group in vectors.chunks(TOGETHER) {
        if let Ok(group) = <&[&Vector<K>; TOGETHER]>::try_from(group) {
            for (i, line) in left.iter_mut().enumerate() {
                let scale: [f32; TOGETHER] = std::array::from_fn(|n| weight * group[n][i]);
                for j in i / 8 * 8..K {
                    let mut sum = 0.0;
                    for n in 0..TOGETHER {
                        sum += scale[n] * group[n][j];
                    }
                    line[j] += sum;
                }
            }
            continue;
        }
        for vector in group {
            for (i, line) in left.iter_mut().enumerate() {
                for (cell, value) in line.iter_mut().zip(*vector) {
                    *cell += weight * vector[i] * value;
                }
            }
        }
    }
}

/// The x of `left` x = `right`, by the root of Cholesky. `left` is lost on the way.
fn solve<const K: usize>(left: &mut Square<K>, right: &mut Vector<K>) {
    for i in 0..K {
        let scale = 1.0 / left[i][i].sqrt();
        left[i].iter_mut().for_each(|cell| *cell *= scale);
        let line = left[i];
        for below in i + 1..K {
            let times = line[below];
            for (cell, value) in left[below].iter_mut().zip(&line) {
                *cell -= times * value;
            }
        }
    }
    for i in 0..K {
        right[i] /= left[i][i];
        for j in i + 1..K {
            right[j] -= right[i] * left[i][j];
        }
    }
    for i in (0..K).rev() {
        let after: f32 = (i + 1..K).map(|j| left[i][j] * right[j]).sum();
        right[i] = (right[i] - after) / left[i][i];
    }
}

/// `opinions`: the vector of each thing this line has an opinion on, and how much it is loved.
fn vector_of<const K: usize>(
    opinions: impl Iterator<Item = (usize, f32)>,
    vectors: &[Vector<K>],
    base: &Square<K>,
    known: f32,
    weight: f32,
) -> Vector<K> {
    let (mut left, mut right) = (*base, [0.0; K]);
    let mut theirs = Vec::new();
    for (other, love) in opinions {
        let vector = &vectors[other];
        for (cell, value) in right.iter_mut().zip(vector) {
            *cell += (known + love) * value;
        }
        theirs.push(vector);
    }
    add_squares(&mut left, &theirs, weight);
    solve(&mut left, &mut right);
    right
}

/// The opinions of all lines, as `solved` receives them.
struct Lines<'a> {
    starts: &'a [i64],
    others: &'a [i64],
    love: &'a [f32],
}

/// All the vectors, one after the other. `vectors` and `overlap` come in the same way.
fn all<const K: usize>(lines: &Lines, vectors: &[f32], overlap: &[f32], weights: &Weights) -> Vec<f32> {
    let vectors: Vec<Vector<K>> =
        vectors.chunks(K).map(|vector| vector.try_into().expect("K numbers in each line")).collect();
    let mut base = [[0.0; K]; K];
    for i in 0..K {
        base[i] = std::array::from_fn(|j| weights.unknown_weight * overlap[i * K + j]);
        base[i][i] += weights.caution;
    }
    let found: Vec<Vector<K>> = lines
        .starts
        .par_windows(2)
        .map(|ends| {
            let line = ends[0] as usize..ends[1] as usize;
            if line.is_empty() {
                return [0.0; K];
            }
            let others = lines.others[line.clone()].iter().map(|&other| other as usize);
            let opinions = others.zip(lines.love[line].iter().copied());
            vector_of(opinions, &vectors, &base, weights.known, 1.0 - weights.unknown_weight)
        })
        .collect();
    found.into_flattened()
}

/// What Python calls. The opinions of line n go from `starts[n]` to the start of the next one, the last one of `starts`
/// being the end. A line without any gets zeros.
#[pyfunction]
#[pyo3(signature = (starts, others, love, vectors, overlap, *, weights))]
pub fn solved<'py>(
    py: Python<'py>,
    starts: PyReadonlyArray1<'py, i64>,
    others: PyReadonlyArray1<'py, i64>,
    love: PyReadonlyArray1<'py, f32>,
    vectors: PyReadonlyArray2<'py, f32>,
    overlap: PyReadonlyArray2<'py, f32>,
    weights: Weights,
) -> PyResult<Bound<'py, PyArray2<f32>>> {
    let (count, dimensions) = (vectors.shape()[0], vectors.shape()[1]);
    let lines = Lines { starts: starts.as_slice()?, others: others.as_slice()?, love: love.as_slice()? };
    let fits = lines.others.len() == lines.love.len()
        && lines.starts.first() == Some(&0)
        && lines.starts.last() == Some(&(lines.others.len() as i64))
        && lines.starts.is_sorted()
        && lines.others.iter().all(|other| (0..count as i64).contains(other))
        && overlap.shape() == [dimensions; 2];
    if !fits {
        return Err(PyValueError::new_err("the opinions do not fit the vectors"));
    }
    let (vectors, overlap) = (vectors.as_slice()?, overlap.as_slice()?);
    // The app has 32 dimensions; the others are for the simulations.
    let solve_all = match dimensions {
        8 => all::<8>,
        16 => all::<16>,
        32 => all::<32>,
        64 => all::<64>,
        _ => return Err(PyValueError::new_err("8, 16, 32 or 64 dimensions")),
    };
    let found = py.detach(|| solve_all(&lines, vectors, overlap, &weights));
    let table = Array2::from_shape_vec((lines.starts.len() - 1, dimensions), found).expect("a vector for each line");
    Ok(table.into_pyarray(py))
}
