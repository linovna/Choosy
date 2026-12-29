import { timeoutManager } from "@tanstack/react-query";
import { configure } from "@testing-library/react-native";

// One second is not enough on a computer that runs all the checks at once. As on the site, this is only when to give up: a test waits no
// longer than it needs. Under the time given to a whole test, `testTimeout`, so that the message says what is missing.
configure({ asyncUtilTimeout: 10_000 });

// What the queries keep is forgotten after an hour, or a day: Jest would wait for that before it ends.
const LONG = 60_000;
timeoutManager.setTimeoutProvider({
  setTimeout: (then, ms) => {
    const timer = setTimeout(then, ms) as unknown as NodeJS.Timeout;
    if (ms > LONG) timer.unref?.();
    return timer;
  },
  clearTimeout: (timer) => clearTimeout(timer),
  setInterval: (then, ms) => setInterval(then, ms) as unknown as NodeJS.Timeout,
  clearInterval: (timer) => clearInterval(timer),
});

// A finger stays down for 130 ms in each touch of `userEvent`: the time of a third of the tests. No screen looks at it.
jest.mock("@testing-library/react-native/dist/user-event/utils/wait", () => ({
  wait: ({ advanceTimers }: { advanceTimers: (ms: number) => Promise<void> | void }) => Promise.all([new Promise<void>((done) => setTimeout(done, 0)), advanceTimers(0)]),
}));
