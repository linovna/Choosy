//! Bradley-Terry fitted on the duels: a descent track by track, from the ratings already there.
//!
//! `app/services/rating_service.py` explains the method, holds the settings and calls `refitted`. The ids stay there: a
//! track, a person or a view is here its place in a list, which costs nothing to look up.

use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;
use std::collections::BTreeMap;

/// The constants of the Python file, under the same names. PyO3 reads them from its dictionary.
#[derive(FromPyObject)]
#[pyo3(from_item_all)]
pub struct Settings {
    pub logit: f64,
    pub start_rating: f64,
    pub spread: f64,
    pub spread_weight: f64,
    pub tail_degrees: f64,
    pub strong_gap: f64,
    pub strong_gap_doubt: f64,
    pub draw_weight: f64,
    pub repeat: f64,
    pub repeat_weight: f64,
    pub personal_spread: f64,
    pub personal_weight: f64,
    pub drift: f64,
    pub largest_step: f64,
}

impl Settings {
    /// How strongly the Student law holds a rating near the start, compared with a normal one.
    pub fn tail(&self, away: f64, spread2: f64) -> f64 {
        (self.tail_degrees + 1.0) / (self.tail_degrees + away.powi(2) / spread2)
    }

    /// The spread, squared, of `count` values whose squares add up to `total`, held near its usual value.
    pub fn spread2_of(&self, total: f64, count: usize) -> f64 {
        (self.spread_weight * self.spread.powi(2) + total) / (self.spread_weight + count as f64)
    }

    /// The same for what separates each person from the group.
    pub fn personal2_of(&self, total: f64, count: usize) -> f64 {
        (self.personal_weight * self.personal_spread.powi(2) + total) / (self.personal_weight + count as f64)
    }

    fn bounded(&self, step: f64) -> f64 {
        step.clamp(-self.largest_step, self.largest_step)
    }
}

/// What a finished ranking says of a track: the part of a `TrackRating` that the other files read.
#[derive(FromPyObject)]
pub struct Rated {
    pub rating: f64,
    pub doubt: f64,
}

/// A `TrackRating` of Python, read from its attributes.
#[derive(FromPyObject)]
pub struct TrackRating {
    rating: f64,
    doubt: f64,
    start: Option<f64>,
    start_doubt: Option<f64>,
}

/// A `Voice` of Python: how one person answers.
#[derive(FromPyObject)]
pub struct Voice {
    strong_gap: f64,
    draw_gap: f64,
    repeat: f64,
}

impl Voice {
    /// What each duel of a pair that met that many times counts for.
    fn worth(&self, met: f64) -> f64 {
        1.0 / (1.0 + (met - 1.0) * self.repeat)
    }
}

/// Person, first track, second track, answer for the first one (2 to -2), number of times.
type Tally = (usize, usize, usize, i8, u32);

struct Track {
    /// The common rating, counted from the start of everyone.
    common: f64,
    doubt2: f64,
    /// Where the previous period left it, and its doubt.
    start: Option<(f64, f64)>,
    /// Those of the people who played it.
    views: Vec<usize>,
}

/// One track as one person sees it.
struct View {
    track: usize,
    voice: usize,
    /// What this person adds to the common rating. It stays at 0 for someone who ranks alone.
    leaning: f64,
    doubt2: f64,
    /// Slope and curvature of the likelihood at the last step.
    pull: f64,
    bend: f64,
    duels: Vec<Seen>,
}

/// A duel seen from one of its two tracks.
struct Seen {
    /// The other track, as the same person sees it.
    other: usize,
    answer: i8,
    count: f64,
    met: f64,
}

/// A duel from outside: the views of its two tracks.
struct Duel {
    first: usize,
    second: usize,
    answer: i8,
    count: f64,
    met: f64,
}

/// What a person answered to one pair, without the draws in `won` and `lost`.
#[derive(Default)]
struct Pair {
    met: f64,
    won: f64,
    lost: f64,
}

struct Fit {
    settings: Settings,
    tracks: Vec<Track>,
    voices: Vec<Voice>,
    views: Vec<View>,
    duels: Vec<Duel>,
    /// By the views of its two tracks. In order, unlike a `HashMap`: the same duels give the same ratings to the last digit.
    pairs: BTreeMap<(usize, usize), Pair>,
    spread: f64,
    personal_spread: f64,
    months: f64,
}

impl Fit {
    fn new(
        settings: Settings,
        ratings: Vec<TrackRating>,
        voices: Vec<Voice>,
        tallies: &[Tally],
        spread: f64,
        months: f64,
    ) -> Self {
        let mut tracks: Vec<Track> = ratings
            .into_iter()
            .map(|track| Track {
                common: track.rating - settings.start_rating,
                doubt2: track.doubt.powi(2),
                start: track.start.map(|start| start - settings.start_rating).zip(track.start_doubt),
                views: Vec::new(),
            })
            .collect();

        let mut seen: Vec<(usize, usize)> =
            tallies.iter().flat_map(|&(voice, first, second, ..)| [(first, voice), (second, voice)]).collect();
        seen.sort_unstable();
        seen.dedup();
        let view_of = |track, voice| seen.binary_search(&(track, voice)).expect("listed just above");
        let mut views: Vec<View> = seen
            .iter()
            .map(|&(track, voice)| View {
                track,
                voice,
                leaning: 0.0,
                doubt2: 0.0,
                pull: 0.0,
                bend: 0.0,
                duels: Vec::new(),
            })
            .collect();
        for (view, &(track, _)) in seen.iter().enumerate() {
            tracks[track].views.push(view);
        }

        let mut duels: Vec<Duel> = tallies
            .iter()
            .map(|&(voice, first, second, answer, count)| Duel {
                first: view_of(first, voice),
                second: view_of(second, voice),
                answer,
                count: f64::from(count),
                met: 0.0,
            })
            .collect();
        let mut pairs: BTreeMap<(usize, usize), Pair> = BTreeMap::new();
        for duel in &duels {
            let pair = pairs.entry(duel.pair()).or_default();
            pair.met += duel.count;
            if duel.answer != 0 {
                let low_won = (duel.answer > 0) == (duel.first < duel.second);
                *(if low_won { &mut pair.won } else { &mut pair.lost }) += duel.count;
            }
        }
        for duel in &mut duels {
            let Duel { first, second, answer, count, .. } = *duel;
            duel.met = pairs[&duel.pair()].met;
            views[first].duels.push(Seen { other: second, answer, count, met: duel.met });
            views[second].duels.push(Seen { other: first, answer: -answer, count, met: duel.met });
        }
        let personal_spread = settings.personal_spread;
        Self { settings, tracks, voices, views, duels, pairs, spread, personal_spread, months }
    }

    /// Nobody has a taste apart from the group when ranking alone.
    fn shared(&self) -> bool {
        self.voices.len() > 1
    }

    /// Every rating, the spread and the habits of each person.
    fn run(&mut self, sweeps: usize) {
        self.find_draw_gaps();
        for _ in 0..sweeps {
            for track in 0..self.tracks.len() {
                self.step(track);
            }
            self.fit_spread();
            if self.shared() {
                self.fit_personal_spread();
            }
            self.fit_strong_gaps();
            self.fit_repeats();
        }
    }

    /// One Newton step on a track, for the group and for each person at once, the others staying where they are.
    fn step(&mut self, track: usize) {
        let (center, hold) = self.held(track);
        let (mut gradient, mut curvature) = (hold * (center - self.tracks[track].common), hold);
        let (shared, own) = (self.shared(), 1.0 / self.personal_spread.powi(2));
        for i in 0..self.tracks[track].views.len() {
            let view = self.tracks[track].views[i];
            let (slope, bend) = self.slope(view);
            if shared {
                let pull = slope - own * self.views[view].leaning;
                (self.views[view].pull, self.views[view].bend) = (pull, bend);
                // What these duels still say of the common rating, once this person may have a taste of their own.
                gradient += slope - bend * pull / (bend + own);
                curvature += bend * own / (bend + own);
            } else {
                gradient += slope;
                curvature += bend;
            }
        }
        let step = self.settings.bounded(gradient / curvature);
        self.tracks[track].common += step;
        self.tracks[track].doubt2 = 1.0 / curvature;
        if shared {
            for &view in &self.tracks[track].views {
                let view = &mut self.views[view];
                view.leaning += self.settings.bounded((view.pull - view.bend * step) / (view.bend + own));
                view.doubt2 = 1.0 / (view.bend + own);
            }
        }
    }

    /// Where a rating is held, and how strongly.
    fn held(&self, track: usize) -> (f64, f64) {
        let (track, spread2) = (&self.tracks[track], self.spread.powi(2));
        match track.start {
            None => (0.0, self.settings.tail(track.common, spread2) / spread2),
            Some((start, doubt)) => {
                (start, 1.0 / (doubt.powi(2) + self.settings.drift.powi(2) * self.months).min(spread2))
            }
        }
    }

    /// The rating that this person gives the track.
    fn rating(&self, view: usize) -> f64 {
        let view = &self.views[view];
        self.tracks[view.track].common + view.leaning
    }

    /// Slope and curvature of the likelihood of the answers of a person, along the rating they give the track.
    fn slope(&self, view: usize) -> (f64, f64) {
        let logit = self.settings.logit;
        let voice = &self.voices[self.views[view].voice];
        let (strong, margin) = (voice.strong_gap * logit, voice.draw_gap * logit);
        let mine = self.rating(view);
        let (mut gradient, mut curvature) = (0.0, 0.0);
        for duel in &self.views[view].duels {
            let gap = (mine - self.rating(duel.other)) * logit;
            // sigmoid(gap - low) and sigmoid(gap - high), low and high being the bounds of the gap felt.
            let (a, b) = match duel.answer {
                0 => (sigmoid(gap + margin), sigmoid(gap - margin)),
                1 => (sigmoid(gap - margin), sigmoid(gap - strong)),
                -1 => (sigmoid(gap + strong), sigmoid(gap + margin)),
                2 => (sigmoid(gap - strong), 0.0),
                _ => (1.0, sigmoid(gap + strong)),
            };
            let weight = duel.count * voice.worth(duel.met);
            gradient += weight * (1.0 - a - b);
            curvature += weight * (a * (1.0 - a) + b * (1.0 - b));
        }
        (gradient * logit, curvature * logit.powi(2))
    }

    /// From the share of draws of each person, as if their duels were all even: they nearly are.
    fn find_draw_gaps(&mut self) {
        let mut answers = vec![(0.0, 0.0); self.voices.len()];
        for duel in &self.duels {
            let (draws, all) = &mut answers[self.views[duel.first].voice];
            *all += duel.count;
            if duel.answer == 0 {
                *draws += duel.count;
            }
        }
        for (voice, (draws, all)) in self.voices.iter_mut().zip(answers) {
            let share: f64 = draws / (all + self.settings.draw_weight);
            voice.draw_gap = (2.0 * share.atanh() / self.settings.logit).min(voice.strong_gap / 2.0);
        }
    }

    fn fit_spread(&mut self) {
        let spread2 = self.spread.powi(2);
        let weighted = |t: &Track| self.settings.tail(t.common, spread2) * (t.common.powi(2) + t.doubt2);
        let total = self.tracks.iter().map(weighted).sum();
        self.spread = self.settings.spread2_of(total, self.tracks.len()).sqrt();
    }

    fn fit_personal_spread(&mut self) {
        let total = self.views.iter().map(|view| view.leaning.powi(2) + view.doubt2).sum();
        self.personal_spread = self.settings.personal2_of(total, self.views.len()).sqrt();
    }

    /// One Newton step for each person towards what their "much better" most likely means.
    fn fit_strong_gaps(&mut self) {
        let (logit, held) = (self.settings.logit, 1.0 / self.settings.strong_gap_doubt.powi(2));
        let mut steps: Vec<(f64, f64)> =
            self.voices.iter().map(|v| (-(v.strong_gap / self.settings.strong_gap).ln() * held, held)).collect();
        for duel in self.duels.iter().filter(|duel| duel.answer != 0) {
            let voice = &self.voices[self.views[duel.first].voice];
            let side = f64::from(duel.answer.signum());
            let gap = (self.rating(duel.first) - self.rating(duel.second)) * logit * side;
            let strong = voice.strong_gap * logit;
            let far = sigmoid(gap - strong);
            let (slope, bend) = if duel.answer.abs() == 2 {
                let slope = (far - 1.0) * strong;
                (slope, far * (1.0 - far) * strong.powi(2) - slope)
            } else {
                let between = (sigmoid(gap - voice.draw_gap * logit) - far).max(1e-12);
                let slope = far * (1.0 - far) / between * strong;
                (slope, slope.powi(2) + slope * ((1.0 - 2.0 * far) * strong - 1.0))
            };
            let weight = duel.count * voice.worth(duel.met);
            let (score, curvature) = &mut steps[self.views[duel.first].voice];
            *score += weight * slope;
            // The real curvature: a smaller one makes the steps too long, and the gap then swings without ever settling.
            *curvature += weight * bend.max(slope.powi(2));
        }
        for (voice, (score, curvature)) in self.voices.iter_mut().zip(steps) {
            voice.strong_gap *= (score / curvature).clamp(-0.3, 0.3).exp();
        }
    }

    /// From how much more often each person answers a pair the same way than the gap alone would explain.
    fn fit_repeats(&mut self) {
        let known = self.settings.repeat_weight;
        let mut repeats = vec![(self.settings.repeat * known, known); self.voices.len()];
        for (&(low, high), &Pair { won, lost, .. }) in &self.pairs {
            let duels = won + lost;
            if duels < 2.0 {
                continue;
            }
            let chance = sigmoid((self.rating(low) - self.rating(high)) * self.settings.logit);
            let by_luck = chance.powi(2) + (1.0 - chance).powi(2);
            // Among all the ways to take two of these duels, those with the same answer.
            let agreed = (won * (won - 1.0) + lost * (lost - 1.0)) / (duels * (duels - 1.0));
            let (seen, most) = &mut repeats[self.views[low].voice];
            *seen += (duels - 1.0) * (agreed - by_luck);
            *most += (duels - 1.0) * (1.0 - by_luck);
        }
        for (voice, (seen, most)) in self.voices.iter_mut().zip(repeats) {
            voice.repeat = (seen / most).clamp(0.0, 1.0);
        }
    }

    /// The rating of a track and its doubt. That of a group is the mean of those of its members, one voice each.
    fn found(&self, track: usize) -> (f64, f64) {
        let track = &self.tracks[track];
        let leanings: f64 = track.views.iter().map(|&view| self.views[view].leaning).sum();
        let mean = leanings / self.voices.len().max(1) as f64;
        (self.settings.start_rating + track.common + mean, track.doubt2.sqrt())
    }
}

impl Duel {
    /// The same whichever side each track was on.
    fn pair(&self) -> (usize, usize) {
        (self.first.min(self.second), self.first.max(self.second))
    }
}

fn sigmoid(x: f64) -> f64 {
    1.0 / (1.0 + (-x.clamp(-700.0, 700.0)).exp())
}

/// The rating and the doubt of each track, then the three habits of each person, and the spread.
type Fitted = (Vec<(f64, f64)>, Vec<(f64, f64, f64)>, f64);

/// What Python calls. `only`: these tracks alone move, and the habits stay as they are.
#[pyfunction]
#[pyo3(signature = (tracks, voices, tallies, *, spread, months, sweeps, only, settings))]
#[allow(clippy::too_many_arguments)]
pub fn refitted(
    py: Python<'_>,
    tracks: Vec<TrackRating>,
    voices: Vec<Voice>,
    tallies: Vec<Tally>,
    spread: f64,
    months: f64,
    sweeps: usize,
    only: Option<Vec<usize>>,
    settings: Settings,
) -> PyResult<Fitted> {
    let (nb_tracks, nb_voices) = (tracks.len(), voices.len());
    let known = |&(voice, first, second, answer, _): &Tally| {
        voice < nb_voices && first < nb_tracks && second < nb_tracks && first != second && answer.abs() <= 2
    };
    if !tallies.iter().all(known) || only.iter().flatten().any(|&track| track >= nb_tracks) {
        return Err(PyValueError::new_err("the duels do not fit the tracks and the people"));
    }
    // Python can do something else meanwhile.
    let fitted = py.detach(|| {
        let mut fit = Fit::new(settings, tracks, voices, &tallies, spread, months);
        match &only {
            None => fit.run(sweeps),
            Some(few) => (0..sweeps).for_each(|_| few.iter().for_each(|&track| fit.step(track))),
        }
        let shown = only.unwrap_or_else(|| (0..nb_tracks).collect());
        let ratings: Vec<(f64, f64)> = shown.into_iter().map(|track| fit.found(track)).collect();
        (ratings, fit.voices.iter().map(|v| (v.strong_gap, v.draw_gap, v.repeat)).collect(), fit.spread)
    });
    // A division by zero is an error in Python, but not here: it must not reach the database.
    if fitted.0.iter().any(|(rating, doubt)| !rating.is_finite() || !doubt.is_finite()) {
        return Err(PyValueError::new_err("these duels give no rating"));
    }
    Ok(fitted)
}
