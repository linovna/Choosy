import { connect } from "./device";
import { api, session, type Daily, type MatchupResult } from "./api";
import { ownDay, sayStreak, sayToday, withDuels } from "./daily";
import { Outbox } from "./outbox";

connect({ site: "", kept: { read: () => null, write: () => undefined }, token: { read: () => "me", write: () => undefined, erase: () => undefined } });

const daily = (over: Partial<Daily> = {}): Daily => ({
  day: "2026-03-29",
  goal: 10,
  duels: 0,
  streak: 3,
  longest: 3,
  has_rest: true,
  week: [{ day: "2026-03-28", is_reached: true, is_forgiven: false }, { day: "2026-03-29", is_reached: false, is_forgiven: false }],
  ...over,
});

test("the day is that of the clock of the device, not of the server", () => {
  expect(ownDay(new Date(2026, 2, 29, 0, 5))).toBe("2026-03-29");
  expect(ownDay(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31");
});

test("the duel that reaches the goal adds the day, and taking it back removes it", () => {
  expect(withDuels(daily({ duels: 8 }), 1)).toMatchObject({ duels: 9, streak: 3 });
  const done = withDuels(daily({ duels: 9 }), 1);
  expect(done).toMatchObject({ duels: 10, streak: 4, longest: 4 });
  expect(done.week.map((day) => day.is_reached)).toEqual([true, true]);
  expect(withDuels(done, 1)).toMatchObject({ duels: 11, streak: 4 });
  expect(withDuels(done, -1)).toMatchObject({ duels: 9, streak: 3 });
  expect(withDuels(daily(), -1).duels).toBe(0);
});

test("a streak that ended is not told, only that one starts", () => {
  expect([sayToday(daily({ duels: 6 })), sayStreak(daily())]).toEqual(["6 of 10 duels today", "3 days in a row"]);
  expect([sayToday(daily({ duels: 12 })), sayStreak(daily({ streak: 1 }))]).toEqual(["Done for today", "1 day in a row"]);
  expect(sayStreak(daily({ streak: 0, longest: 12 }))).toBe("A streak starts today");
});

test("an answer that waits for the network keeps its day, and so does its undo", async () => {
  vi.useFakeTimers({ now: new Date(2026, 2, 28, 23, 58), toFake: ["Date"] });
  const kept = { text: null as string | null };
  const store = { read: () => kept.text, write: (text: string) => void (kept.text = text) };
  const submit = vi.spyOn(api, "submitResult").mockResolvedValue({ comparison_id: 7 } as MatchupResult);
  const undo = vi.spyOn(api, "undoResult").mockResolvedValue({ ok: true });
  session.set(null);
  const key = new Outbox(store).add({ to: { playlist_id: 1 }, track_a_id: 1, track_b_id: 2, result: "A" });
  // The app is opened again the day after.
  vi.setSystemTime(new Date(2026, 2, 29, 9));
  session.set("a-token");
  const later = new Outbox(store);
  await later.emptied();
  expect(submit).toHaveBeenCalledWith(expect.objectContaining({ day: "2026-03-28" }));
  new Outbox(store).undo(key, { playlist_id: 1 });
  await vi.waitFor(() => expect(undo).toHaveBeenCalledWith(7, "2026-03-28"));
  vi.useRealTimers();
});
