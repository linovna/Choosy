import { PLACEMENT_MATCHES, PODIUM_FROM, RECORDS } from "./ranking";

/** The figures that "How it works" tells. Those of the server, which `rules.test.ts` reads to check them. */
export const RULES = {
  START_RATING: 800,
  STRONG_GAP: 400,
  SKIP_REST: 10,
  MEETING_COST: 100,
  FAVOURITE_BOOST: 1.5,
  FAVOURITE_SHARE: 0.2,
  SURPRISE_CHANCE: 0.25,
  DUELS_PER_DOSE: 2,
  LONG_PLAYLIST: 30,
  DUELS_BEFORE_PAUSE: 20,
  FIRST_SET_DUELS: 6,
  STANDOUT_BELOW: 0.05,
  MOST_FAVOURITES: 3,
  FAVOURITES_BELOW: 0.2,
  COMPARABLE_FROM: 2,
  MIN_TRACKS: 5,
  FINALISTS: 12,
  FINALISTS_PER_RANKING: 3,
  RANKINGS_FOR_A_FINAL: 3,
  FINAL_DUELS: 4,
  FAVOURITES: 5,
  MIX_FORGOTTEN_VISITS: 3,
  // "The maths" goes further.
  SPREAD: 300,
  SPREAD_WEIGHT: 5,
  TAIL_DEGREES: 4,
  STRONG_GAP_DOUBT: 2,
  DRAW_WEIGHT: 10,
  REPEAT: 0.5,
  REPEAT_WEIGHT: 5,
  PERSONAL_SPREAD: 150,
  PERSONAL_WEIGHT: 5,
  DRIFT: 30,
  TIED_WITHIN: 0.05,
  FULL_SWEEPS: 10,
  PAIR_SWEEPS: 5,
  PRIOR_TRACKS: 3,
  SURE_FROM: 18,
  CLEAR: 0.25,
  CLEAR_GAP: 0.5,
  FINALIST_ADVANTAGE: 0.7,
  PLACEMENT_MATCH_THRESHOLD: PLACEMENT_MATCHES,
  PODIUM_FROM,
};

/** Those of the tastes. Apart, since some have the name of another one. */
export const TASTES = {
  DIMENSIONS: 32,
  UNKNOWN_WEIGHT: 0.02,
  CAUTION: 15,
  SWEEPS: 10,
  CLOSEST_PAIRS: 0.15,
  NEIGHBOURS: 30,
  EARLY_STEPS: 120,
  EARLY_PULL: 12,
  VECTOR_TRACKS: 40,
  MIN_PEOPLE: 200,
  CROWD: 1000,
};

/** Chance that a track this many points ahead is preferred, as in Elo. */
export const chanceToWin = (gap: number) => 1 / (1 + 10 ** (-gap / 400));

/** Duels before the first pause, with this many tracks: each plays twice at most, and a pair meets once. */
export function doseOf(tracks: number) {
  if (tracks >= RULES.LONG_PLAYLIST) return RULES.DUELS_BEFORE_PAUSE;
  return Math.min((tracks * RULES.DUELS_PER_DOSE) / 2, (tracks * (tracks - 1)) / 2);
}

/** The fewest duels that give each record: a duel counts for its two tracks. */
export const duelsForRecords = (tracks: number) => RECORDS.map(({ name, rounds }) => ({ name, rounds, duels: Math.ceil((tracks * rounds) / 2) }));
