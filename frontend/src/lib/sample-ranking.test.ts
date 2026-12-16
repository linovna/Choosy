import { nextStep, ranked, startRanking } from "@/lib/sample-ranking";

test("every step changes the order, and the winner climbs", () => {
  let state = startRanking(5);
  for (let i = 0; i < 1000; i++) {
    const before = ranked(state.ratings);
    state = nextStep(state);
    const after = ranked(state.ratings);
    const { winner } = state.duel!;
    expect(after.indexOf(winner)).toBeLessThan(before.indexOf(winner));
  }
});
