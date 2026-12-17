/**
 * The maths of the tastes, as `taste_model.py` and `taste_map.py` do them, small enough for the figures of "How it works".
 * The test compares them with the server's.
 */
import { mean, randomFrom } from "@/lib/rating-maths";

export type Vector = number[];

const KNOWN = 1;
const UNKNOWN_WEIGHT = 0.02;
export const CLOSEST_PAIRS = 0.15;
const NEIGHBOURS = 30;
const STEPS = 350;
const EARLY_STEPS = 120;
const EARLY_PULL = 12;

export const dot = (a: Vector, b: Vector) => a.reduce((sum, value, i) => sum + value * b[i]!, 0);
const unit = (a: Vector) => {
  const length = Math.max(Math.sqrt(dot(a, a)), 1e-9);
  return a.map((value) => value / length);
};

/** Two draws of a normal law at once would be thrifty; one is enough here. */
export const normalFrom = (random: () => number) => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

/** A small system of equations, by elimination. Its table is symmetric and positive: no pivot is needed. */
function solveSystem(table: number[][], right: Vector): Vector {
  const rows = table.map((row, i) => [...row, right[i]!]);
  const n = right.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const factor = rows[j]![i]! / rows[i]![i]!;
      for (let k = i; k <= n; k++) rows[j]![k]! -= factor * rows[i]![k]!;
    }
  const answer = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let left = rows[i]![n]!;
    for (let k = i + 1; k < n; k++) left -= rows[i]![k]! * answer[k]!;
    answer[i] = left / rows[i]![i]!;
  }
  return answer;
}

/** The best vector of each line of the table, when those of the columns are known. `null`: a cell nobody filled. */
export function solve(lines: (number | null)[][], known: Vector[], caution: number): Vector[] {
  const size = known[0]!.length;
  const range = Array.from({ length: size }, (_, i) => i);
  return lines.map((line) => {
    const weight = (i: number) => (line[i] === null ? UNKNOWN_WEIGHT : 1);
    const table = range.map((a) => range.map((b) => known.reduce((sum, v, i) => sum + weight(i) * v[a]! * v[b]!, a === b ? caution : 0)));
    const right = range.map((a) => known.reduce((sum, v, i) => sum + (line[i] === null ? 0 : (KNOWN + line[i]!) * v[a]!), 0));
    return solveSystem(table, right);
  });
}

const turned = <T>(table: T[][]) => table[0]!.map((_, i) => table.map((row) => row[i]!));

export const ALBUMS = 6;
export const SONGS_PER_ALBUM = 6;
export const TURNS = 10;
const FANS = [9, 8, 7];

export interface Turn {
  people: Vector[];
  songs: Vector[];
  /** What each person would think of each song, against the others of its album. */
  guesses: number[][];
  /** Share of the pairs of songs, inside the albums nobody told us about, that the guesses put in the right order. */
  right: number;
}

/** Opinions measured inside each album, as everywhere else in the app. */
const insideAlbums = (line: number[]) => line.map((value, i) => value - mean(albumOf(line, i)));
const albumOf = (line: number[], i: number) => {
  const start = Math.floor(i / SONGS_PER_ALBUM) * SONGS_PER_ALBUM;
  return line.slice(start, start + SONGS_PER_ALBUM);
};

/**
 * Made-up people of three families, who each ranked a few albums. Two numbers describe them instead of 32, so that they can be
 * drawn: `told` is what they said, `turns` what the calculation makes of it, turn after turn.
 */
export function smallWorld(seed = 7) {
  const random = randomFrom(seed);
  const families = FANS.flatMap((count, family) => Array.from({ length: count }, () => family));
  const tastes = families.map((family) => {
    const angle = (family / FANS.length) * 2 * Math.PI + 0.5 + 0.22 * normalFrom(random);
    return [Math.cos(angle), Math.sin(angle)];
  });
  const traits = Array.from({ length: ALBUMS * SONGS_PER_ALBUM }, (_, i) => {
    const angle = ((i % SONGS_PER_ALBUM) / SONGS_PER_ALBUM) * 2 * Math.PI + 0.4 * normalFrom(random);
    return [1.3 * Math.cos(angle), 1.3 * Math.sin(angle)];
  });
  const truth = tastes.map((taste) => insideAlbums(traits.map((trait) => dot(taste, trait))));
  const ranked = tastes.map((_, person) => {
    const first = person % ALBUMS;
    return new Set([first, (first + 1 + Math.floor(random() * (ALBUMS - 1))) % ALBUMS, Math.floor(random() * ALBUMS)]);
  });
  const told = truth.map((line, person) =>
    line.map((value, i) => (ranked[person]!.has(Math.floor(i / SONGS_PER_ALBUM)) ? value + 0.25 * normalFrom(random) : null)),
  );

  let songs: Vector[] = traits.map(() => [0.1, 0.1, 0.1].map((size) => size * normalFrom(random)));
  let people: Vector[] = tastes.map(() => [0, 0, 0]);
  const turns: Turn[] = [];
  for (let turn = 0; turn <= TURNS; turn++) {
    if (turn) {
      people = solve(told, songs, 1);
      songs = solve(turned(told), people, 1);
    }
    const guesses = people.map((person) => insideAlbums(songs.map((song) => dot(person, song))));
    turns.push({ people, songs, guesses, right: rightPairs(guesses, truth, told) });
  }
  return { families, told, truth, turns };
}

function rightPairs(guesses: number[][], truth: number[][], told: (number | null)[][]) {
  let right = 0;
  let pairs = 0;
  told.forEach((line, p) =>
    line.forEach((cell, i) => {
      if (cell !== null) return;
      for (let j = i + 1; Math.floor(j / SONGS_PER_ALBUM) === Math.floor(i / SONGS_PER_ALBUM); j++) {
        pairs++;
        const order = (guesses[p]![i]! - guesses[p]![j]!) * (truth[p]![i]! - truth[p]![j]!);
        right += order > 0 ? 1 : order === 0 ? 0.5 : 0;
      }
    }),
  );
  return right / pairs;
}

const CROWD_FAMILIES = [46, 34, 26, 16, 8];
const CROWD_DIMENSIONS = 12;

/** Made-up tastes: five families of unequal sizes, and a few people on their own. */
export function crowd(seed = 3) {
  const random = randomFrom(seed);
  const anywhere = () => unit(Array.from({ length: CROWD_DIMENSIONS }, () => normalFrom(random)));
  const centres = CROWD_FAMILIES.map(anywhere);
  const families = CROWD_FAMILIES.flatMap((count, family) => Array.from({ length: count }, () => family)).concat(new Array<number>(10).fill(-1));
  const people = families.map((family) => (family < 0 ? anywhere() : unit(centres[family]!.map((value) => value + 0.17 * normalFrom(random)))));
  return { families, people };
}

/** How close two people must be to share a taste: among the closest pairs of the crowd. */
export function closeFrom(people: Vector[]) {
  const pairs = people.flatMap((a, i) => people.flatMap((b, j) => (i === j ? [] : [dot(a, b)]))).toSorted((a, b) => a - b);
  const at = (1 - CLOSEST_PAIRS) * (pairs.length - 1);
  const low = Math.floor(at);
  return pairs[low]! + (at - low) * ((pairs[low + 1] ?? pairs[low]!) - pairs[low]!);
}

/** How much two people attract each other on the map: as a share of all, the same both ways. */
export function pulls(people: Vector[]): number[][] {
  const count = people.length;
  const wanted = Math.log(Math.min(NEIGHBOURS, Math.max(2, (count - 1) / 3)));
  const shares = people.map((person, i) => {
    const far = people.map((other, j) => (i === j ? Infinity : Math.max(2 - 2 * dot(person, other), 0)));
    const nearest = Math.min(...far);
    let low = 1e-4;
    let high = 1e6;
    let share: number[] = [];
    for (let turn = 0; turn < 40; turn++) {
      const reach = Math.sqrt(low * high);
      share = far.map((distance) => Math.exp(-(distance - nearest) * reach));
      const all = share.reduce((sum, value) => sum + value, 0);
      share = share.map((value) => value / all);
      const entropy = -share.reduce((sum, value) => sum + (value > 0 ? value * Math.log(value) : 0), 0);
      if (entropy > wanted) low = reach;
      else high = reach;
    }
    return share;
  });
  return shares.map((share, i) => share.map((value, j) => (value + shares[j]![i]!) / (2 * count)));
}

export type Spot = [number, number];

/** Places in the plane after each stretch of `every` steps, from a first look at the crowd to the map. */
export function drawMap(people: Vector[], every = 10): Spot[][] {
  const count = people.length;
  const pull = pulls(people);
  let spots = flatten(people);
  const speed = spots.map((): Spot => [0, 0]);
  const gain = spots.map((): Spot => [1, 1]);
  const rate = Math.max(count / EARLY_PULL, 10);
  const moments = [fitted(spots)];
  const near = pull.map((row) => new Array<number>(row.length).fill(0));
  for (let step = 0; step < STEPS; step++) {
    const early = step < EARLY_STEPS;
    let all = 0;
    for (let i = 0; i < count; i++)
      for (let j = 0; j < i; j++) {
        const value = 1 / (1 + (spots[i]![0] - spots[j]![0]) ** 2 + (spots[i]![1] - spots[j]![1]) ** 2);
        near[i]![j] = near[j]![i] = value;
        all += 2 * value;
      }
    const moved = spots.map((spot, i): Spot => {
      const slope = [0, 0];
      for (let j = 0; j < count; j++) {
        if (i === j) continue;
        const force = 4 * (pull[i]![j]! * (early ? EARLY_PULL : 1) - near[i]![j]! / all) * near[i]![j]!;
        slope[0]! += force * (spot[0] - spots[j]![0]);
        slope[1]! += force * (spot[1] - spots[j]![1]);
      }
      return spot.map((value, axis) => {
        const same = Math.sign(slope[axis]!) === Math.sign(speed[i]![axis]!);
        gain[i]![axis] = same ? Math.max(gain[i]![axis]! * 0.8, 0.01) : gain[i]![axis]! + 0.2;
        speed[i]![axis] = (early ? 0.5 : 0.8) * speed[i]![axis]! - rate * gain[i]![axis]! * slope[axis]!;
        return value + speed[i]![axis]!;
      }) as Spot;
    });
    const middle = [0, 1].map((axis) => mean(moved.map((spot) => spot[axis]!)));
    spots = moved.map(([x, y]) => [x - middle[0]!, y - middle[1]!]);
    if ((step + 1) % every === 0) moments.push(fitted(spots));
  }
  return moments;
}

const fitted = (spots: Spot[]) => {
  const most = Math.max(...spots.flat().map(Math.abs));
  return spots.map(([x, y]): Spot => [x / most, y / most]);
};

/** The two directions along which people differ most, found by turning a direction towards where they spread. */
function flatten(people: Vector[]): Spot[] {
  const middle = people[0]!.map((_, i) => mean(people.map((person) => person[i]!)));
  let rest = people.map((person) => person.map((value, i) => value - middle[i]!));
  const random = randomFrom(1);
  const columns = [0, 1].map(() => {
    let axis = unit(middle.map(() => normalFrom(random)));
    for (let turn = 0; turn < 200; turn++) {
      const along = rest.map((person) => dot(person, axis));
      axis = unit(axis.map((_, i) => rest.reduce((sum, person, p) => sum + person[i]! * along[p]!, 0)));
    }
    const along = rest.map((person) => dot(person, axis));
    rest = rest.map((person, p) => person.map((value, i) => value - along[p]! * axis[i]!));
    return along;
  });
  const size = Math.sqrt(mean(columns.flat().map((value) => value ** 2)));
  return people.map((_, p) => [columns[0]![p]! / size, columns[1]![p]! / size]);
}

/** Share of the ten closest people of each person who are still among their ten closest in the plane. */
export function kept(people: Vector[], spots: Spot[], count = 10) {
  // Not a sort: it runs at each move of a slider.
  const closest = (far: (j: number) => number, i: number) => {
    const best: { j: number; gap: number }[] = [];
    for (let j = 0; j < people.length; j++) {
      const gap = j === i ? Infinity : far(j);
      if (best.length === count && gap >= best.at(-1)!.gap) continue;
      let place = best.length;
      while (place > 0 && best[place - 1]!.gap > gap) place--;
      best.splice(place, 0, { j, gap });
      if (best.length > count) best.pop();
    }
    return best.map(({ j }) => j);
  };
  return mean(
    people.map((person, i) => {
      const real = new Set(closest((j) => -dot(person, people[j]!), i));
      return closest((j) => Math.hypot(spots[i]![0] - spots[j]![0], spots[i]![1] - spots[j]![1]), i).filter((j) => real.has(j)).length / count;
    }),
  );
}

export interface Walk {
  spots: Spot[];
  /** Who is on each floor, the top one last. Everyone is on the first. */
  floors: number[][];
  links: [number, number][][];
  target: Spot;
  /** Where one stands at each step, and how many people have been looked at so far. */
  path: { at: number; floor: number; seen: number }[];
}

/** A search from neighbour to neighbour, on a graph with floors as HNSW builds them: the higher, the fewer people. */
export function walk(seed = 5): Walk {
  const random = randomFrom(seed);
  const spots = Array.from({ length: 140 }, (): Spot => [0.04 + 0.92 * random(), 0.05 + 0.9 * random()]);
  const far = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const everyone = spots.map((_, i) => i);
  const floors = [everyone, everyone.filter((i) => i % 5 === 0), everyone.filter((i) => i % 25 === 0)];
  const links = floors.map((floor) => {
    const pairs = new Map<string, [number, number]>();
    for (const i of floor)
      for (const j of floor.filter((other) => other !== i).toSorted((a, b) => far(spots[i]!, spots[a]!) - far(spots[i]!, spots[b]!)).slice(0, 4))
        pairs.set([i, j].toSorted((a, b) => a - b).join(), [i, j]);
    return [...pairs.values()];
  });
  const target: Spot = [0.86, 0.2];
  // From the far side, so that there is a way to go.
  let at = floors[2]!.toSorted((a, b) => far(spots[b]!, target) - far(spots[a]!, target))[0]!;
  const seen = new Set([at]);
  const path: Walk["path"] = [{ at, floor: 2, seen: 1 }];
  for (let floor = 2; floor >= 0; floor--) {
    if (floor < 2) path.push({ at, floor, seen: seen.size });
    for (;;) {
      const around = links[floor]!.flatMap(([a, b]) => (a === at ? [b] : b === at ? [a] : []));
      around.forEach((i) => seen.add(i));
      const best = around.toSorted((a, b) => far(spots[a]!, target) - far(spots[b]!, target))[0];
      if (best === undefined || far(spots[best]!, target) >= far(spots[at]!, target)) break;
      at = best;
      path.push({ at, floor, seen: seen.size });
    }
  }
  path.at(-1)!.seen = seen.size;
  return { spots, floors, links, target, path };
}
