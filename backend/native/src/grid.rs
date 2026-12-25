//! The push of everyone on everyone, at once: each person is shared among the four cells around them, the push of all the
//! cells is one convolution, and each person reads it back from their four cells.

use crate::taste_map::Spot;
use rayon::prelude::*;
use realfft::num_complex::Complex32;
use realfft::{ComplexToReal, RealFftPlanner, RealToComplex};
use rustfft::{Fft, FftPlanner};
use std::sync::Arc;

pub struct Grid {
    side: usize,
    cell: f64,
    usual_cell: f64,
    /// Of the closeness, then of the push along each axis, column after column.
    waves: [Vec<Complex32>; 3],
    rows: Arc<dyn RealToComplex<f32>>,
    rows_back: Arc<dyn ComplexToReal<f32>>,
    columns: Arc<dyn Fft<f32>>,
    columns_back: Arc<dyn Fft<f32>>,
}

/// The four cells around a place, and the part of it that each one gets.
fn corners(spot: Spot, side: usize, cell: f64) -> [(usize, f64); 4] {
    let at = spot.map(|value| value / cell + side as f64 / 2.0);
    let corner = at.map(|value| value.floor());
    let part = [at[0] - corner[0], at[1] - corner[1]];
    let first = corner[0] as usize * side + corner[1] as usize;
    [
        (first, (1.0 - part[0]) * (1.0 - part[1])),
        (first + 1, (1.0 - part[0]) * part[1]),
        (first + side, part[0] * (1.0 - part[1])),
        (first + side + 1, part[0] * part[1]),
    ]
}

fn size_of(spots: &[Spot]) -> f64 {
    spots.iter().flatten().fold(0.0, |most, value| most.max(value.abs()))
}

impl Grid {
    pub fn around(spots: &[Spot], usual_cell: f64) -> Self {
        // Some room to grow, and finer cells for a small map.
        let width = 2.6 * size_of(spots) + 4.0;
        // Sizes that a Fourier transform likes.
        let side = (6..20)
            .flat_map(|k| [1 << k, 3 << (k - 1)])
            .find(|&side| side as f64 >= width / usual_cell)
            .expect("no map is that large");
        let cell = usual_cell.min(width / side as f64);
        let mut real = RealFftPlanner::new();
        let mut complex = FftPlanner::new();
        let mut grid = Self {
            side,
            cell,
            usual_cell,
            waves: Default::default(),
            rows: real.plan_fft_forward(2 * side),
            rows_back: real.plan_fft_inverse(2 * side),
            columns: complex.plan_fft_forward(2 * side),
            columns_back: complex.plan_fft_inverse(2 * side),
        };
        // Twice as wide as the map, so that its two edges do not push each other: the second half is the negative distances.
        let step = |i: usize| (if i < side { i as f64 } else { i as f64 - 2.0 * side as f64 }) * cell;
        let near = |down: f64, across: f64| 1.0 / (1.0 + down * down + across * across);
        grid.waves = [
            grid.wave(2 * side, |i, j| near(step(i), step(j)) as f32),
            grid.wave(2 * side, |i, j| (step(i) * near(step(i), step(j)).powi(2)) as f32),
            grid.wave(2 * side, |i, j| (step(j) * near(step(i), step(j)).powi(2)) as f32),
        ];
        grid
    }

    pub fn fits(&self, spots: &[Spot]) -> bool {
        let (size, half) = (size_of(spots), self.side as f64 * self.cell / 2.0);
        size < half - 2.0 * self.cell && (self.cell == self.usual_cell || size > 0.3 * half)
    }

    /// The push on each person, as a share of the closeness of all.
    pub fn push(&self, spots: &[Spot]) -> Vec<Spot> {
        let mut crowd = vec![0.0; self.side * self.side];
        for &spot in spots {
            for (cell, part) in corners(spot, self.side, self.cell) {
                crowd[cell] += part;
            }
        }
        let wave = self.wave(self.side, |i, j| if j < self.side { crowd[i * self.side + j] as f32 } else { 0.0 });
        let fields: Vec<Vec<f32>> = self.waves.par_iter().map(|of| self.field(&wave, of)).collect();
        let read: Vec<[f64; 3]> = spots
            .par_iter()
            .map(|&spot| {
                let around = corners(spot, self.side, self.cell);
                [0, 1, 2].map(|i| around.iter().map(|&(cell, part)| f64::from(fields[i][cell]) * part).sum())
            })
            .collect();
        // In order, for the same people to always make the same map, however many cores there are.
        let near: f64 = read.iter().map(|values| values[0]).sum();
        let all = (near - spots.len() as f64).max(1e-9);
        read.into_iter().map(|[_, down, across]| [down / all, across / all]).collect()
    }

    /// The Fourier transform of a picture whose rows after `nb_rows` are empty, column after column.
    fn wave(&self, nb_rows: usize, value: impl Fn(usize, usize) -> f32 + Sync) -> Vec<Complex32> {
        let (long, wide) = (2 * self.side, self.side + 1);
        let mut lines = vec![Complex32::default(); nb_rows * wide];
        lines.par_chunks_mut(wide).enumerate().for_each(|(i, line)| {
            let mut row: Vec<f32> = (0..long).map(|j| value(i, j)).collect();
            self.rows.process(&mut row, line).expect("the sizes are those of the plan");
        });
        let mut wave = vec![Complex32::default(); wide * long];
        wave.par_chunks_mut(long).enumerate().for_each(|(j, column)| {
            for (i, place) in column.iter_mut().take(nb_rows).enumerate() {
                *place = lines[i * wide + j];
            }
            self.columns.process(column);
        });
        wave
    }

    /// Back from the waves: multiplying two of them is the same as adding the push of each cell on each other.
    fn field(&self, wave: &[Complex32], of: &[Complex32]) -> Vec<f32> {
        let (side, long) = (self.side, 2 * self.side);
        let mut both: Vec<Complex32> = wave.par_iter().zip(of).map(|(a, b)| a * b).collect();
        both.par_chunks_mut(long).for_each(|column| self.columns_back.process(column));
        let scale = 1.0 / (long * long) as f32;
        let mut field = vec![0.0; side * side];
        field.par_chunks_mut(side).enumerate().for_each(|(i, line)| {
            let mut waves: Vec<Complex32> = (0..=side).map(|j| both[j * long + i]).collect();
            // The first and the last one of a real row have no imaginary part, up to the rounding.
            waves[0].im = 0.0;
            waves[side].im = 0.0;
            let mut row = vec![0.0; long];
            self.rows_back.process(&mut waves, &mut row).expect("the sizes are those of the plan");
            for (place, value) in line.iter_mut().zip(&row) {
                *place = value * scale;
            }
        });
        field
    }
}
