/**
 * For `npm run check`: notes the files of the repository that a file of tests uses, so that it only runs again when one of them changes.
 * Added to the tests of the three packages, by their configuration. Does nothing when they are started in another way.
 *
 * V8 counts the calls. A page that is loaded with the others but never shown has no function called: `isCalled` says so.
 */
const { Session } = require("node:inspector");
const { writeFileSync } = require("node:fs");
const { createHash } = require("node:crypto");
const { join, resolve } = require("node:path");

const folder = process.env.CHOOSY_NOTES;
const wasCalled = (one) => one.ranges[0].count > 0;
const root = resolve(__dirname, "..") + "/";

if (folder) {
  const session = new Session();
  session.connect();
  /** In fact at once: the program that asks is the one that answers. */
  const ask = (method, params) => {
    let answer;
    session.post(method, params, (error, result) => {
      if (error) throw error;
      answer = result;
    });
    return answer;
  };
  ask("Profiler.enable");
  ask("Profiler.startPreciseCoverage", { callCount: true, detailed: false });

  afterAll(() => {
    const used = {};
    for (const { url, functions } of ask("Profiler.takePreciseCoverage").result) {
      const path = url.replace(/^file:\/\//, "").replace(/[?#].*$/, "");
      if (!path.startsWith(root) || path.includes("/node_modules/")) continue;
      const [script, whole, ...inside] = functions.sort((a, b) => a.ranges[0].startOffset - b.ranges[0].startOffset || b.ranges[0].endOffset - a.ranges[0].endOffset);
      const isCalled = inside.some(wasCalled);
      if (isCalled || wasCalled(script) || (whole && wasCalled(whole))) used[path.slice(root.length)] ||= isCalled;
    }
    ask("Profiler.stopPreciseCoverage");
    session.disconnect();
    const test = expect.getState().testPath;
    writeFileSync(join(folder, createHash("sha1").update(test).digest("hex") + ".json"), JSON.stringify({ test: test.slice(root.length), used }));
  });
}
