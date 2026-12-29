import "@testing-library/jest-dom/vitest";
import { configure, getConfig } from "@testing-library/react";
import "@/lib/device";

// `findBy` and `waitFor` end as soon as they can: this is only when to give up. A long page takes 0.8 s to draw here, and several
// times that while other sessions use the computer: the second given by default was not enough.
configure({ asyncUtilTimeout: 10_000 });

// Each attempt of `findBy` and `waitFor` that finds nothing makes an error with the whole page in its message: a tenth of the time of
// the tests. Only the message of the last one is read, before the page goes: it is written then.
const { getElementError: write } = getConfig();
function getElementError(message: string | null, container: Element) {
  const error = new Error();
  error.name = "TestingLibraryElementError";
  // The place shown is that of the test, not this one.
  Error.captureStackTrace(error, getElementError);
  let whole: string | undefined;
  return Object.defineProperty(error, "message", { configurable: true, get: () => (whole ??= write(message, container).message) });
}
configure({ getElementError });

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
