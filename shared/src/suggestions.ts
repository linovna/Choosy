import type { Playlist } from "./api";

const SUGGESTIONS = 3;

/**
 * What to rank instead of `current`: one to finish, one never started, and any other, in an order that is drawn too.
 * A place nothing fits goes to any other. `others` are those that may be suggested, without `current`; the archived ones are left out.
 */
export function drawSuggestions(current: Playlist | undefined, others: Playlist[], random = Math.random): Playlist[] {
  const left = shuffled(others.filter((p) => !p.is_archived), random);
  const take = (fits: (p: Playlist) => boolean) => {
    const fitting = left.filter(fits);
    const taken = fitting.find((p) => p.kind === current?.kind) ?? fitting[0];
    return taken ? left.splice(left.indexOf(taken), 1) : [];
  };
  const drawn = [...take((p) => p.nb_comparisons > 0 && p.placement_progress < 1), ...take((p) => p.nb_comparisons === 0)];
  return shuffled([...drawn, ...left.slice(0, SUGGESTIONS - drawn.length)], random);
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
