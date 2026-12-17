import "@testing-library/jest-dom/vitest";

// The tests of the duel spent more than half of their time waiting for this pause. It leaves time
// to choose the same song again, even when all the files run at once.
vi.mock("@/lib/result-pause", () => ({ RESULT_MS: 300, LATE_CLICK_MS: 0 }));

// jsdom has no audio and no matchMedia.
window.HTMLMediaElement.prototype.play = () => Promise.resolve();
window.HTMLMediaElement.prototype.pause = () => {};
window.matchMedia ??= (query: string) =>
  ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }) as unknown as MediaQueryList;
// Nor sizes.
window.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
// Nor canvas.
HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
