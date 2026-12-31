import { api, ApiError, session, type DividingDuel, type HomeToday, type MatchupResult } from "@choosy/shared/api";
import { ownDay } from "@choosy/shared/daily";
import { Outbox } from "@choosy/shared/outbox";
import { homeTodayQuery } from "@choosy/shared/queries";
import { waitFor } from "@testing-library/react-native";
import "@/device/connect";
import { SplitLine } from "@/home/split-line";
import { testClient } from "@/test/in-app";

const contender = (track_id: number) => ({ track: { track_id, title: `Song ${track_id}`, artist: "", preview_url: "https://sound", cover_url: null }, elo_rating: 800, matches_played: 5 });
const duel = { playlist_id: 7, track_a: contender(1), track_b: contender(2), friends_a: [], friends_b: [], share_a: null, chosen: null, comparison_id: null } as unknown as DividingDuel;

function setUp(of = duel) {
  session.set("a-token");
  const client = testClient();
  const key = homeTodayQuery().queryKey;
  client.setQueryData<HomeToday>(key, { duel: of, song: null, day_song: null, group: null });
  const sound = { heard: null as number | null, tell: () => undefined as void };
  const player = {
    stop: jest.fn(),
    getPlayingTrackId: () => sound.heard,
    subscribe: (listener: () => void) => {
      sound.tell = listener;
      return () => undefined;
    },
  };
  const showError = jest.fn();
  const line = new SplitLine(of, { client, outbox: new Outbox({ read: () => null, write: () => undefined }), player, findPreview: async () => null, showError });
  line.open();
  return { line, client, sound, showError, chosen: () => client.getQueryData<HomeToday>(key)?.duel?.chosen };
}

test("an answer goes where those of any duel go, and the card stays with it", async () => {
  const submit = jest.spyOn(api, "submitResult").mockResolvedValue({ comparison_id: 30, next: null } as unknown as MatchupResult);
  const undo = jest.spyOn(api, "undoResult").mockResolvedValue({ ok: true });
  const { line, sound, chosen } = setUp();
  sound.heard = 2;
  sound.tell();
  line.decide("A+");
  line.goOn();
  expect(line.get().outcome?.verdict).toBe("A+");
  expect(chosen()).toBe("A");
  await waitFor(() => expect(submit).toHaveBeenCalledWith(expect.objectContaining({ playlist_id: 7, track_a_id: 1, track_b_id: 2, result: "A+", first_heard: "B" })));
  // Not twice.
  line.decide("B");
  expect(line.get().outcome?.verdict).toBe("A+");
  // Late news of the server do not undo it.
  line.know(duel);
  expect(line.get().outcome).not.toBeNull();

  const before = line.get().duel!.id;
  await line.undo(null);
  expect(line.get().outcome).toBeNull();
  // Another card, that leans the same way.
  expect(line.get().duel!.id).not.toBe(before);
  expect(line.get().duel!.id % 2).toBe(0);
  expect(chosen()).toBeNull();
  await waitFor(() => expect(undo).toHaveBeenCalledWith(30, ownDay()));
});

test("an answer that is refused is taken back", async () => {
  jest.spyOn(api, "submitResult").mockRejectedValue(new ApiError("This ranking is gone.", 404));
  const { line, showError, chosen } = setUp();
  line.decide("B");
  await waitFor(() => expect(showError).toHaveBeenCalledWith("This ranking is gone."));
  expect(line.get().outcome).toBeNull();
  expect(chosen()).toBeNull();
});

test("what was answered before is still there, and what was answered elsewhere comes", () => {
  expect(setUp({ ...duel, chosen: "B" }).line.get().outcome?.verdict).toBe("B");
  const { line } = setUp();
  line.know({ ...duel, chosen: "A" });
  expect(line.get().outcome?.verdict).toBe("A");
});
