import { PreviewPlayer } from "@/lib/player";

function setup() {
  const audio = new Audio();
  const player = new PreviewPlayer(audio);
  const play = vi.spyOn(audio, "play").mockImplementation(async () => {
    audio.dispatchEvent(new Event("playing"));
  });
  return { audio, player, play };
}

test("starting a preview replaces the one being played", async () => {
  const { audio, player } = setup();
  await player.play(1, "https://p.test/1.mp3");
  await player.play(2, "https://p.test/2.mp3");
  expect(player.getState()).toMatchObject({ trackId: 2, status: "playing" });
  expect(audio.src).toBe("https://p.test/2.mp3");
});

test("a slow lookup does not start a preview that was abandoned", async () => {
  const { player, play } = setup();
  let resolve!: (url: string) => void;
  const slow = player.play(1, () => new Promise((r) => (resolve = r)));
  player.stop();
  resolve("https://p.test/1.mp3");
  await slow;
  expect(play).not.toHaveBeenCalled();
  expect(player.getState().status).toBe("idle");
});

test("toggle pauses then resumes", async () => {
  const { player } = setup();
  await player.play(1, "https://p.test/1.mp3");
  player.toggle(1, "https://p.test/1.mp3");
  expect(player.getState().status).toBe("paused");
  player.toggle(1, "https://p.test/1.mp3");
  expect(player.getState().status).toBe("playing");
});

test("autoplay refused by the browser is not reported as a broken preview", async () => {
  const { player, play } = setup();
  play.mockRejectedValue(new DOMException("blocked", "NotAllowedError"));
  await player.play(1, "https://p.test/1.mp3");
  expect(player.getState().status).toBe("paused");
});

test("a missing preview is an error", async () => {
  const { player } = setup();
  await player.play(1, () => Promise.reject(new Error("404")));
  expect(player.getState().status).toBe("error");
});

test("a preview that reaches its end tells its listeners, a paused or stopped one does not", async () => {
  const { audio, player } = setup();
  const ended = vi.fn();
  const unsubscribe = player.onEnded(ended);

  await player.play(1, "https://p.test/1.mp3");
  player.toggle(1, "https://p.test/1.mp3");
  expect(ended).not.toHaveBeenCalled();

  player.toggle(1, "https://p.test/1.mp3");
  audio.dispatchEvent(new Event("ended"));
  expect(ended).toHaveBeenCalledExactlyOnceWith(1);
  expect(player.getState()).toMatchObject({ trackId: 1, status: "paused", progress: 0 });

  player.stop();
  audio.dispatchEvent(new Event("ended"));
  expect(ended).toHaveBeenCalledOnce();

  unsubscribe();
  await player.play(2, "https://p.test/2.mp3");
  audio.dispatchEvent(new Event("ended"));
  expect(ended).toHaveBeenCalledOnce();
});
