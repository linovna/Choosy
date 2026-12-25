import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";
import "@/lib/device";

// `findBy` and `waitFor` end as soon as they can: this is only when to give up. A long page takes 0.8 s to draw here, and several
// times that while other sessions use the computer: the second given by default was not enough.
configure({ asyncUtilTimeout: 10_000 });

// The tests of the duel spent more than half of their time waiting for this pause. It leaves time
// to choose the same song again, even when all the files run at once.
vi.mock("@choosy/shared/result-pause", () => ({ RESULT_MS: 300, LAST_RESULT_MS: 300, LATE_CLICK_MS: 0 }));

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
