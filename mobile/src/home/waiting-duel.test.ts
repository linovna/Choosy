import type { LineDuel } from "@choosy/shared/duel-line";
import { writeAll } from "@/device/answers";
import { forgetQueries, queries } from "@/device/queries";
import { waitingDuel } from "@/home/waiting-duel";

const side = (track_id: number) => ({ track: { track_id, title: `Song ${track_id}`, preview_url: "https://sound" }, elo_rating: 800, matches_played: 3 });
const duel = { id: 1, track_a: side(1), track_b: side(2), to: { playlist_id: 7 }, isPause: true } as unknown as LineDuel;

/** The app, closed then opened again: nothing is left in memory. */
const reopen = () => {
  writeAll();
  queries.clear();
};

test("the duel that waits is there when the app opens again, until it is answered", () => {
  waitingDuel.keep(7, duel);
  reopen();
  expect(waitingDuel.of(8)).toBeUndefined();
  // Without the address of its previews, which does not last.
  expect(waitingDuel.of(7)).toEqual({ track_a: { ...side(1), track: { ...side(1).track, preview_url: null } }, track_b: { ...side(2), track: { ...side(2).track, preview_url: null } } });
  waitingDuel.keep(7, undefined);
  reopen();
  expect(waitingDuel.of(7)).toBeUndefined();
});

test("it is not there for the next person", () => {
  waitingDuel.keep(7, duel);
  forgetQueries();
  expect(waitingDuel.of(7)).toBeUndefined();
});
