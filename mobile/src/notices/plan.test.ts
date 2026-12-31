import type { Daily, FeaturedMusic, Final, FriendActivity, Playlist } from "@choosy/shared/api";
import { FRENCH } from "@choosy/shared/fr/french";
import { speak } from "@choosy/shared/i18n";
import { newsOf } from "@/notices/news";
import { type Memory, type News, NOTHING, opened, planOf, reminderOf, usualTime } from "@/notices/plan";

const at = (hour: number, minute = 0) => hour * 60 + minute;
const NOW = new Date(2026, 2, 26, 22, 40);
const news = (key: string, kind: News["kind"] = "record"): News => ({ key, kind, path: `/${key}`, ways: [{ title: "first", body: "" }, { title: "second", body: "" }] });
const MANY = () => [news("a"), news("b"), news("c"), news("d", "week")];
const memory = (more: Partial<Memory> = {}): Memory => ({ ...NOTHING, ...more });
const daysTo = (planned: { at: number }[], from = NOW) => planned.map((p) => Math.round((new Date(p.at).setHours(12) - new Date(from).setHours(12)) / 86_400_000));

test("the hour is the usual one, never at night", () => {
  expect(usualTime([])).toBe(at(18));
  expect(usualTime([at(8), at(8)])).toBe(at(18));
  expect(usualTime([at(12, 30), at(19), at(12, 40), at(19, 20), at(19, 10)])).toBe(at(19, 10));
  // Late in the evening, or in the middle of the night: the evening before.
  expect(usualTime([at(23, 50), at(0, 10), at(0, 20)])).toBe(at(20, 30));
  expect(usualTime([at(6, 30), at(6, 45), at(7)])).toBe(at(9));
});

test("three notices further and further apart, then silence, each with something else to say", () => {
  const planned = planOf(memory({ openings: [at(19), at(19), at(19)] }), NOW, MANY);
  expect(daysTo(planned)).toEqual([3, 10, 30]);
  // Not the same kind twice in a row while there is another.
  expect(planned.map((p) => p.key)).toEqual(["a", "d", "b"]);
  // The clocks change in between, in Europe as in America.
  expect(planned.map((p) => new Date(p.at).getHours())).toEqual([19, 19, 19]);
  // The same kind says it another way.
  expect(planned.map((p) => p.title)).toEqual(["first", "first", "second"]);
});

test("nothing to say is nothing said, and the same news does not come back", () => {
  expect(planOf(memory(), NOW, () => [])).toEqual([]);
  expect(planOf(memory(), NOW, () => [news("a")])).toHaveLength(1);
  const told = [{ key: "a", kind: "record" as const, at: NOW.getTime() - 20 * 86_400_000 }];
  // It may again two months after.
  expect(planOf(memory({ told }), NOW, () => [news("a")]).map((p) => p.key)).toEqual([]);
  expect(planOf(memory({ told: [{ ...told[0]!, at: NOW.getTime() - 61 * 86_400_000 }] }), NOW, () => [news("a")])).toHaveLength(1);
});

test("less and less when they lead to nothing, then none", () => {
  const plan = (ignored: number) => daysTo(planOf(memory({ ignored }), NOW, MANY));
  expect(plan(1)).toEqual([7, 27]);
  expect(plan(2)).toEqual([20]);
  expect(plan(4)).toEqual([20]);
  expect(plan(5)).toEqual([]);
});

test("an opening says whether a notice led to it", () => {
  const hour = 3600_000;
  const told = [{ key: "a", kind: "record" as const, at: NOW.getTime() - 5 * hour }, { key: "b", kind: "week" as const, at: NOW.getTime() + 5 * hour }];
  const after = opened(memory({ told, ignored: 1 }), NOW);
  // The one still to come was cancelled: it can be told later.
  expect([after.ignored, after.told.map((t) => t.key)]).toEqual([2, ["a"]]);
  // Counted once.
  expect(opened(after, new Date(NOW.getTime() + hour)).ignored).toBe(2);
  expect(opened(memory({ told, ignored: 1 }), NOW, { byNotice: true }).ignored).toBe(0);
  expect(opened(memory({ told: [{ ...told[0]!, at: NOW.getTime() - hour }], ignored: 1 }), NOW).ignored).toBe(0);
});

test("a moment in another app is not another opening", () => {
  const first = opened(NOTHING, NOW);
  expect(first.openings).toEqual([at(22, 40)]);
  expect(opened(first, new Date(NOW.getTime() + 60_000)).openings).toHaveLength(1);
  expect(opened(first, new Date(NOW.getTime() + 3600_000)).openings).toHaveLength(2);
});

describe("what my music has to say", () => {
  const album = (playlist_id: number, more: Partial<Playlist> = {}) =>
    ({ playlist_id, deezer_id: -playlist_id, kind: "album", title: `Album ${playlist_id}`, artist: "Someone", role: "owner", nb_tracks: 10, nb_comparisons: 20, nb_rounds: 4, record_progress: 0.9, ...more }) as Playlist;
  const weekly = (id: number, day: string): FeaturedMusic => ({ day, deezer_id: id, title: `Weekly ${id}`, artist: `Artist ${id}`, album_id: id, album: `Weekly ${id}`, cover_url: null });
  const week = weekly(1, "2026-03-23");
  const weeks = [week, weekly(2, "2026-03-30"), weekly(3, "2026-04-06")];
  const said = (playlists: Playlist[], more: { final?: Final; friends?: FriendActivity[] } = {}) => newsOf({ playlists, weeks, ...more }, NOW);

  test("a record a few duels away, as it was left", () => {
    const [first, ...others] = said([album(1, { record_progress: 0.7 }), album(2), album(3, { record_progress: 0.1 })]);
    expect(first).toMatchObject({ key: "record-2-gold", path: "/playlists/2/duel", ways: [{ title: "4 duels to gold", body: "That is where you left Album 2." }, expect.anything(), expect.anything()] });
    expect(others.map((n) => n.key)).toEqual(["record-1-gold"]);
  });

  test("nothing about what I archived", () => {
    expect(said([album(2, { is_archived: true })])).toEqual([]);
  });

  test("the album of the week only when it means something to me", () => {
    const friend = { kind: "album", deezer_id: week.deezer_id, nb_friends: 1 } as FriendActivity;
    expect(said([])).toEqual([]);
    expect(said([album(1, { artist: week.artist, record_progress: 0.1 })]).map((n) => n.ways[0]!.body)).toEqual([`You already ranked ${week.artist}. How would you?`]);
    expect(said([], { friends: [friend] })[0]).toMatchObject({ key: `week-${week.deezer_id}`, path: `/albums/${week.deezer_id}`, ways: [{ body: "One of your friends ranked it. How would you?" }, expect.anything()] });
    expect(said([album(1, { deezer_id: week.deezer_id, record_progress: 0.1 })], { friends: [friend] })).toEqual([]);
    // That of the day when it is told.
    const later = new Date(2026, 3, 6, 18);
    expect(newsOf({ playlists: [], weeks, friends: weeks.map(({ deezer_id }) => ({ ...friend, deezer_id })) }, later)[0]!.key).toBe("week-3");
  });

  test("in French", () => {
    speak("fr", FRENCH);
    const friend = { kind: "album", deezer_id: week.deezer_id, nb_friends: 1 } as FriendActivity;
    const [record, ofTheWeek] = said([album(2)], { friends: [friend] }).map((n) => n.ways);
    speak("en");
    expect(record).toEqual([
      { title: "4 duels avant l’or", body: "C’est là que tu as laissé Album 2." },
      { title: "Bientôt l’or pour Album 2", body: "Il ne reste que 4 duels." },
      { title: "Deux titres. Un choix.", body: "Encore 4 duels avant l’or pour Album 2." },
    ]);
    expect(ofTheWeek![0]).toEqual({ title: `Album de la semaine\u202f: ${week.title}`, body: "Quelqu’un parmi tes amis l’a classé. Et toi\u202f?" });
  });

  test("the final, when there is something to play", () => {
    const track = (track_id: number, is_settled: boolean) => ({ track: { track_id }, is_settled });
    const final = { rankings_needed: 0, is_decided: false, is_over: false, progress: 0, finalists: [track(1, false), track(2, false)] } as unknown as Final;
    expect(said([], { final })[0]).toMatchObject({ key: "final", path: "/final", ways: [{ title: "Your final is ready" }] });
    expect(said([], { final: { ...final, is_decided: true, finalists: [track(9, false), track(1, true)] } as unknown as Final })[0]!.key).toBe("final-9");
    expect(said([], { final: { ...final, is_over: true } })).toEqual([]);
    expect(said([], { final: { ...final, rankings_needed: 1 } })).toEqual([]);
  });
});

describe("the goal of the day", () => {
  const daily = (over: Partial<Daily> = {}): Daily => ({ day: "2026-03-26", goal: 10, duels: 0, streak: 4, longest: 4, has_rest: true, week: [], ...over });
  const evenings = memory({ openings: [at(19), at(19), at(19)] });
  const morning = new Date(2026, 2, 26, 8);
  const when = (now: Date, over: Partial<Daily> = {}, more: Partial<Memory> = {}) => {
    const told = reminderOf({ ...evenings, ...more }, now, daily(over));
    return told && [...daysTo([told], now), new Date(told.at).getHours()];
  };

  test("one reminder at the usual time, today when there is time, else tomorrow", () => {
    expect(when(morning)).toEqual([0, 19]);
    expect(when(new Date(2026, 2, 26, 16))).toEqual([1, 19]);
    expect(when(NOW)).toEqual([1, 19]);
    expect(when(morning, { duels: 10 })).toEqual([1, 19]);
  });

  test("nothing without a streak, nor when it would be over by then, nor to who never answers them", () => {
    expect(when(morning, { streak: 1 })).toBeUndefined();
    expect(when(NOW, { has_rest: false })).toBeUndefined();
    expect(when(NOW, { has_rest: false, duels: 12 })).toEqual([1, 19]);
    expect(when(morning, {}, { ignored: 5 })).toBeUndefined();
  });

  test("it says what is true, in two ways", () => {
    expect(reminderOf(evenings, morning, daily())).toMatchObject({ kind: "day", path: "/daily", title: "Your duels of the day", body: "4 days in a row so far. Shall we go on?" });
    const told = [{ key: "day-before", kind: "day" as const, at: 0 }];
    expect(reminderOf({ ...evenings, told }, morning, daily())).toMatchObject({ title: "4 days in a row", body: "10 duels make the next one." });
  });
});
