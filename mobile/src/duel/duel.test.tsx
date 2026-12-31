import { api, session, type MatchupResult, type Pair, type Playlist, type RankedTrack } from "@choosy/shared/api";
import { act, fireEvent, screen, userEvent, waitFor } from "@testing-library/react-native";
import { rankingLine } from "@choosy/shared/duel-line";
import { FRENCH } from "@choosy/shared/fr/french";
import { speak } from "@choosy/shared/i18n";
import { doses } from "@choosy/shared/doses";
import { useState } from "react";
import { makeMutable } from "react-native-reanimated";
import { inApp } from "@/test/in-app";
import { lineOf } from "@/duel/lines";
import { showNumbers } from "@/device/numbers";
import { DuelCard } from "@/duel/card";
import { Fact, type FactOf } from "@/duel/fact";
import { Climb, climbOf } from "@/duel/goal";
import { Rest } from "@/duel/rest";
import { Hesitation, useHesitation } from "@/duel/hesitation";
import { lessons } from "@/duel/lessons";
import { StrongTip, strongTip, useStrongTip } from "@/duel/strong-tip";
import Duel from "@/app/duel/[id]";

// Drawn by the graphics card, or heard.
jest.mock("@/duel/picture", () => ({ CardPicture: () => null, cornerOf: () => 30 }));
jest.mock("@/duel/covers", () => ({ coverImage: async () => null, useCoverImage: () => null }));
jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("@/records/record", () => ({ Record: () => null }));
jest.mock("@/records/record-in-hand", () => ({ RecordInHand: () => null }));
jest.mock("@/device/player", () => ({
  player: { setFast: jest.fn(), toggle: jest.fn(), stop: jest.fn(), play: jest.fn(), prepare: jest.fn(), subscribe: () => () => undefined, onEnded: () => () => undefined, getState: () => ({ trackId: null, status: "idle" }), getPlayingTrackId: () => null },
  usePreviewStatus: () => "idle",
  usePlayingTrackId: () => null,
  useMeasured: jest.fn(),
  useSound: jest.fn(),
}));
jest.mock("@/story/draw", () => ({ drawChallenge: async () => "file:///record.jpg" }));
jest.mock("@/device/deezer-preview", () => ({ previewFromDeezer: async () => null }));
jest.mock("@/device/feel", () => ({ feel: { touch: jest.fn(), choice: jest.fn(), win: jest.fn() } }));
let mockRoutes: { name: string; params?: object }[] = [];
const mockRouter = { canGoBack: () => true, canDismiss: () => true, back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissAll: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({ id: "7" }), useIsFocused: () => true }));
jest.mock("expo-router/react-navigation", () => ({ useNavigationState: (select: (state: object) => unknown) => select({ routes: mockRoutes }) }));

const song = (track_id: number) => ({ track: { track_id, title: `Song ${track_id}`, artist: "Someone", preview_url: "https://p.test", cover: null }, elo_rating: 1000, matches_played: 1 }) as unknown as RankedTrack;
const pair = (a: number, b: number) => ({ track_a: song(a), track_b: song(b) }) as unknown as Pair;
const ALBUM = { playlist_id: 7, title: "An album", kind: "album", nb_tracks: 8, nb_comparisons: 14, placement_progress: 0.2, nb_rounds: 0, record_progress: 0.2, picture_med: null } as unknown as Playlist;

const sent = jest.spyOn(api, "submitResult");
beforeEach(() => {
  session.set("a-token");
  let count = 0;
  jest.spyOn(api, "playlists").mockResolvedValue([ALBUM]);
  jest.spyOn(api, "playlist").mockResolvedValue(ALBUM);
  jest.spyOn(api, "playlistTracks").mockResolvedValue([1, 2, 3].map(song));
  jest.spyOn(api, "me").mockResolvedValue({ is_guest: true } as never);
  jest.spyOn(api, "nextMatchup").mockImplementation(async (id) => {
    count++;
    return { ...pair(count * 2 - 1, count * 2), playlist_id: id, dose_done: count === 3 };
  });
  sent.mockReset().mockResolvedValue({ comparison_id: 1, result: "A", nb_comparisons: 5, placement_progress: 0.25, nb_rounds: 0, record_progress: 0.25, next: null } as unknown as MatchupResult);
});

const choose = (title: string, how: "choose" | "strong") => fireEvent(screen.getByRole("button", { name: title }), "accessibilityAction", { nativeEvent: { actionName: how } });

test("a song chosen leaves for the server, the next duel comes, and the pause suggests something else", async () => {
  await inApp(<Duel />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Song 1" })).toBeOnTheScreen());
  expect(screen.getByText("Tap to listen, swipe to choose")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();

  const at = Date.now();
  await choose("Song 2", "strong");
  await waitFor(() => expect(sent).toHaveBeenCalledWith(expect.objectContaining({ track_a_id: 1, track_b_id: 2, result: "B+" })));
  // The result goes by itself: the very first ones leave time to see which side was chosen.
  await waitFor(() => expect(screen.getByRole("button", { name: "Song 3" })).toBeOnTheScreen(), { timeout: 4000 });
  expect(Date.now() - at).toBeGreaterThan(2000);
  expect(screen.queryByText("Tap to listen, swipe to choose")).toBeNull();

  const user = userEvent.setup();
  await user.press(screen.getByRole("button", { name: "Equal" }));
  await waitFor(() => expect(screen.getByText("Let An album rest")).toBeOnTheScreen(), { timeout: 3000 });
  await user.press(screen.getByRole("button", { name: "Keep going" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Song 5" })).toBeOnTheScreen());
  // The second one is confirmed too: a long swipe is not explained meanwhile.
  await choose("Song 6", "strong");
  expect(screen.queryByText(/^A long swipe puts this song far above/)).toBeNull();
  await act(async () => undefined);
});

test("the pause of a very first set is only a beginning: the album does not rest", async () => {
  jest.spyOn(api, "skins").mockResolvedValue([{ name: "doughnut", how: null, is_earned: true, is_new: true }]);
  const mine = { ...ALBUM, playlist_id: 9 };
  jest.mocked(api.playlists).mockResolvedValue([mine, { ...ALBUM, nb_comparisons: 0 }]);
  const { unmount } = await inApp(<Rest playlist={{ ...mine, nb_comparisons: 5 }} onKeepGoing={jest.fn()} />);
  await waitFor(() => expect(screen.getByText("A good start")).toBeOnTheScreen());
  expect(doses.isResting(9)).toBe(false);
  // There is something to keep, and nothing else to understand yet.
  expect(screen.getByRole("button", { name: "Create an account" })).toBeOnTheScreen();
  expect(screen.queryByText("New skin: Doughnut")).toBeNull();
  expect(screen.queryByRole("button", { name: "Rank An album" })).toBeNull();
  await unmount();
  await inApp(<Rest playlist={mine} onKeepGoing={jest.fn()} />);
  await waitFor(() => expect(screen.getByText("Let An album rest")).toBeOnTheScreen());
  await waitFor(() => expect(doses.isResting(9)).toBe(true));
  expect(await screen.findByText("New skin: Doughnut")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Create an account" })).toBeNull();
});

/** Enough choices for something to be explained. */
const playALot = () => [101, 102, 103, 104, 105].forEach((id) => lessons.chose(id, true));

test("“much better” says what it does, three times", async () => {
  jest.useFakeTimers();
  playALot();
  const Tip = () => (useStrongTip() ? <StrongTip /> : null);
  await inApp(<Tip />);
  const words = /^A long swipe puts this song far above/;
  // Something else was just explained: it waits for the next one.
  lessons.told();
  await act(async () => strongTip.played());
  expect(screen.queryByText(words)).toBeNull();
  for (let i = 0; i < 3; i++) {
    playALot();
    await act(async () => strongTip.played());
    expect(screen.getByText(words)).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(9000));
    expect(screen.queryByText(words)).toBeNull();
  }
  playALot();
  await act(async () => strongTip.played());
  expect(screen.queryByText(words)).toBeNull();
  jest.useRealTimers();
});

test("whoever stays in front of a duel learns what the other answers are for, three times", async () => {
  jest.useFakeTimers();
  const Tip = ({ id }: { id?: number }) => (useHesitation(id) ? <Hesitation /> : null);
  playALot();
  const { rerender } = await inApp(<Tip id={1} />);
  await act(async () => jest.advanceTimersByTime(6000));
  await rerender(<Tip id={2} />);
  await act(async () => jest.advanceTimersByTime(8000));
  expect(screen.queryByText("Can’t decide?")).toBeNull();
  await act(async () => jest.advanceTimersByTime(3000));
  expect(screen.getByText("Can’t decide?")).toBeOnTheScreen();
  // The same duel, longer still or seen again, counts once.
  await act(async () => jest.advanceTimersByTime(30000));
  // Nor does the very next one explain it again.
  await rerender(<Tip id={9} />);
  await act(async () => jest.advanceTimersByTime(30000));
  expect(screen.queryByText("Can’t decide?")).toBeNull();
  for (const id of [3, 4]) {
    playALot();
    await rerender(<Tip id={id} />);
    expect(screen.queryByText("Can’t decide?")).toBeNull();
    await act(async () => jest.advanceTimersByTime(11000));
    expect(screen.getByText("Can’t decide?")).toBeOnTheScreen();
  }
  playALot();
  await rerender(<Tip id={5} />);
  await act(async () => jest.advanceTimersByTime(30000));
  expect(screen.queryByText("Can’t decide?")).toBeNull();
  jest.useRealTimers();
});

test("the name of the album goes back to its page when it is right under, and the arrow leaves for the pages of the app", async () => {
  mockRoutes = [{ name: "index" }, { name: "ranking/[id]/index", params: { id: "7" } }, { name: "duel/[id]", params: { id: "7" } }];
  await inApp(<Duel />);
  await userEvent.press(await screen.findByRole("button", { name: "An album" }));
  expect(mockRouter.back).toHaveBeenCalled();
  await userEvent.press(screen.getByRole("button", { name: "Back" }));
  expect(mockRouter.dismissAll).toHaveBeenCalledTimes(1);
  mockRoutes = [];
  await act(async () => undefined);
});

test("the name of the album leaves the duels for its page", async () => {
  await inApp(<Duel />);
  await waitFor(() => expect(screen.getByRole("button", { name: "An album" })).toBeOnTheScreen());
  await userEvent.press(screen.getByRole("button", { name: "An album" }));
  expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: "/ranking/[id]", params: { id: 7 } });
  expect(screen.getByRole("button", { name: "Back" })).toBeOnTheScreen();
  await act(async () => undefined);
});

test("for who likes figures, the climb says the places and the points", async () => {
  // The duels go on from one test to the next.
  const line = lineOf(rankingLine(7));
  await inApp(<Duel />);
  await waitFor(() => expect(line.get().duel).toBeDefined());
  const first = line.get().duel!.track_a.track.track_id;
  const at = (track_id: number, place: number, place_before: number, rating_before: number, elo_rating: number) => ({ ...song(track_id), place, place_before, rating_before, elo_rating, matches_played: 4 });
  sent.mockResolvedValue({ comparison_id: 1, result: "A", nb_comparisons: 5, placement_progress: 0.9, nb_rounds: 0, record_progress: 0.9, next: null, move: { track_id: first, around: [at(first, 1, 3, 1000.4, 1014.6), at(901, 2, 1, 1010, 1001), at(902, 3, 2, 1005, 1000)] } } as unknown as MatchupResult);
  await act(async () => showNumbers(true));
  await waitFor(() => expect(screen.getByRole("button", { name: `Song ${first}` })).toBeOnTheScreen());
  await choose(`Song ${first}`, "choose");
  await waitFor(() => expect(screen.getByLabelText(`Song ${first} is now number 1. 2 places up, 15 points more`)).toBeOnTheScreen());
  expect(screen.getByText("+15")).toBeOnTheScreen();
  await act(async () => showNumbers(false));
  expect(screen.queryByText("+15")).toBeNull();
  await act(async () => undefined);
});

test("after Equal too, the places show if the answer moved a song", () => {
  const at = (track_id: number, place: number, place_before: number, rating_before: number, elo_rating: number) => ({ ...song(track_id), place, place_before, rating_before, elo_rating, matches_played: 4 });
  const after = (...first: [number, number, number, number]) => ({ verdict: "D", change: { move: { track_id: 1, around: [at(1, ...first), at(2, 3, 1, 1010, 1001), at(3, 1, 2, 1005, 1005)] } } }) as unknown as Parameters<typeof climbOf>[0];
  expect(climbOf(after(2, 3, 990, 1003))).toMatchObject({ winner: 1, rose: 1, up: 1, points: 13 });
  expect(climbOf(after(2, 2, 1000, 1000))).toBeNull();
});

test("in French, what is left before the record, the answers, and what the last one changed", async () => {
  const change = (up: number, points: number) => ({ up, points, winner: 1, rose: Math.max(0, up), rows: [{ ...song(1), place: 2, place_before: 2 + up, rating_before: 1000 }] });
  speak("fr", FRENCH);
  await act(async () => showNumbers(true));
  await inApp(
    <>
      <Duel />
      <Climb {...change(1, 15)} />
      <Climb {...change(-2, -1)} />
    </>,
  );
  await waitFor(() => expect(screen.getByText("17 duels avant l’or")).toBeOnTheScreen());
  for (const name of ["Annuler", "Égalité", "Passer"]) expect(screen.getByRole("button", { name })).toBeOnTheScreen();
  expect(screen.getByLabelText("Song 1 est maintenant numéro 2. 1 place gagnée, 15 points de plus")).toBeOnTheScreen();
  expect(screen.getByLabelText("Song 1 est maintenant numéro 2. 2 places perdues, 1 point de moins")).toBeOnTheScreen();
  await act(async () => {
    showNumbers(false);
    speak("en");
  });
});

test("after Undo, the card says what the answer was, until another one is given", async () => {
  const card = (undone?: "A+" | "B") => <DuelCard duel={{ ...pair(1, 2), id: 1, to: { playlist_id: 7 }, isPause: false, starts: 0, isAudible: true, undone }} size={382} place="now" outcome={null} drag={makeMutable(0)} spot={makeMutable({ x: 0, y: 0 })} hasArtists onListen={jest.fn()} onChoose={jest.fn()} />;
  const { rerender } = await inApp(card("B"));
  expect(screen.getByRole("button", { name: "Song 2, Someone" })).toHaveAccessibilityValue({ text: "Your choice" });
  expect(screen.getByText("Your choice", { includeHiddenElements: true })).toBeOnTheScreen();
  await rerender(card("A+"));
  expect(screen.getByRole("button", { name: "Song 1, Someone" })).toHaveAccessibilityValue({ text: "Much better" });
  await rerender(card());
  expect(screen.queryByText("Much better", { includeHiddenElements: true })).toBeNull();
});

test("a song without an excerpt says so on the card, and can still be chosen", async () => {
  const silent = pair(1, 2);
  silent.track_b.track.preview_url = null;
  const choose = jest.fn();
  await inApp(<DuelCard duel={{ ...silent, id: 1, to: { playlist_id: 7 }, isPause: false, starts: 0, isAudible: true }} size={382} place="now" outcome={null} drag={makeMutable(0)} spot={makeMutable({ x: 0, y: 0 })} hasArtists onListen={jest.fn()} onChoose={choose} />);
  expect(screen.getAllByText("Cannot be heard for now", { includeHiddenElements: true })).toHaveLength(1);
  await fireEvent(screen.getByRole("button", { name: "Song 2, Someone" }), "accessibilityAction", { nativeEvent: { actionName: "choose" } });
  expect(choose).toHaveBeenCalledWith(1, false);
});

test("a few seconds into a song, its album and its year, asked for when they are not known", async () => {
  jest.useFakeTimers();
  const asked = jest.spyOn(api, "trackRelease").mockResolvedValue({ release_date: "2013-03-12" });
  const track = { ...song(1).track, album: "Cardboard Castles" };
  const factOf: FactOf = ({ album }, year) => [album, year].filter(Boolean).join(", ");
  let hide: (isHidden: boolean) => void;
  const Shown = () => {
    const [isHidden, setHidden] = useState(false);
    hide = setHidden;
    return <Fact song={track} factOf={factOf} isHidden={isHidden} />;
  };
  await inApp(<Shown />);
  expect(asked).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTimeAsync(2000));
  await act(async () => jest.advanceTimersByTimeAsync(2100));
  expect(screen.getByRole("link", { name: "Cardboard Castles, 2013" })).toBeOnTheScreen();
  // Something else takes its place, and leaves it: the time listened to counts.
  await act(async () => hide(true));
  expect(screen.queryByRole("link")).toBeNull();
  await act(async () => hide(false));
  expect(screen.getByRole("link")).toBeOnTheScreen();
  jest.useRealTimers();
});

test("a title keeps only the brackets that help to choose, on their own line, and a screen reader hears the whole", async () => {
  const titled = pair(1, 2);
  titled.track_a.track.title = "Heroes (Live) (Remastered 2009)";
  await inApp(<DuelCard duel={{ ...titled, id: 1, to: { playlist_id: 7 }, isPause: false, starts: 0, isAudible: false }} size={382} place="now" outcome={null} drag={makeMutable(0)} spot={makeMutable({ x: 0, y: 0 })} hasArtists onListen={jest.fn()} onChoose={jest.fn()} />);
  expect(screen.getByRole("button", { name: "Heroes (Live) (Remastered 2009), Someone" })).toBeOnTheScreen();
  expect(screen.getByText("Heroes", { includeHiddenElements: true })).toBeOnTheScreen();
  expect(screen.getByText("(Live)", { includeHiddenElements: true })).toBeOnTheScreen();
});
