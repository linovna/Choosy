/**
 * `npm run check`: the checks of what changed since `dev`, and nothing else. `npm run check -- --all`: everything, as the CI does.
 *
 * The files changed say which parts are concerned: the linters and the types, whose caches do the rest, then the tests. Of these,
 * only run those that never passed on this very code. Each run notes what a test uses, functions for Python
 * (backend/tests/only_changed.py), files for the others (scripts/note-modules.cjs): a page leads to nearly every other by its
 * imports, but a test only calls a few. What passed is kept in the folder of git, for all the worktrees of the computer.
 *
 * What would escape: what only PostgreSQL does, the style sheets, the look of a page, a file that changes nothing in those that a test
 * used but takes the place of one (`x.ios.tsx` beside `x.tsx`), a test whose result depends on another one. `--all` catches the last two.
 */
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, globSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { cpus, tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { parseArgs } from "node:util";

const ROOT = resolve(import.meta.dirname, "..");
const DAY = 86_400_000;
/** As in backend/tests/only_changed.py: a clock or a date may change a result too. */
const KEPT_FOR = 7 * DAY;
/** A part that did not end after as much work never will. */
const LONGEST = 15 * 60_000;
/** Of one file of tests, as several sessions work on their own branch. */
const VERSIONS = 6;

const { values: options } = parseArgs({
  options: {
    all: { type: "boolean", default: false },
    since: { type: "string" },
    "no-backend": { type: "boolean", default: false },
    python: { type: "string" },
    workers: { type: "string" },
    help: { type: "boolean", short: "h", default: false },
  },
});
if (options.help) {
  console.log(`npm run check -- [options]

  --all             everything, whatever changed
  --since <commit>  what changed since that commit, instead of dev
  --no-backend      only the site, the app and what they share, as one of the two jobs of the CI does
  --python <path>   the Python to use, or $CHOOSY_PYTHON. Without it, backend/.venv, then that of the main folder
  --workers <n>     how many processes at once, instead of what the computer has free`);
  process.exit();
}

/** The cores that nobody uses now, as several sessions work on the same computer. Two are left to its owner, but four are always taken. */
async function freeCores() {
  const times = () => cpus().map(({ times }) => ({ idle: times.idle, all: Object.values(times).reduce((a, b) => a + b) }));
  const before = times();
  await wait(400);
  const idle = times().map(({ idle, all }, i) => (idle - before[i].idle) / Math.max(1, all - before[i].all));
  const free = Math.floor(idle.reduce((a, b) => a + b, 0));
  return Math.max(Math.min(4, idle.length), Math.min(free, idle.length - 2));
}
const WORKERS = Number(options.workers) > 0 ? Math.floor(Number(options.workers)) : await freeCores();

const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const at = (path) => join(ROOT, path);
const hash = (...texts) => texts.reduce((whole, text) => whole.update(text).update("\0"), createHash("sha1")).digest("hex").slice(0, 16);
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

// ----- What changed

/** The files changed since dev, committed or not, or null when that is unknown. */
function changedFiles() {
  for (const base of options.since ? [options.since] : ["dev", "origin/dev"]) {
    try {
      const from = git("merge-base", "HEAD", base);
      const files = [git("diff", "--name-only", "--no-renames", "-z", from), git("ls-files", "--others", "--exclude-standard", "-z")];
      return files.flatMap((list) => list.split("\0")).filter(Boolean);
    } catch {
      // Another name.
    }
  }
  if (options.since) throw new Error(`No commit ${options.since}`);
  return null;
}

const changed = options.all ? null : changedFiles();
const isChanged = (pattern) => changed === null || changed.some((file) => pattern.test(file));

/** The libraries, and what notes the files used by a test. */
const COMMON = "package(-lock)?\\.json$|scripts/";
const concerns = {
  backend: isChanged(/^backend\//),
  rust: isChanged(/^backend\/native\/(src\/|Cargo|rustfmt)/),
  shared: isChanged(new RegExp(`^(shared/|${COMMON})`)),
  site: isChanged(new RegExp(`^(frontend/|shared/|${COMMON})`)),
  app: isChanged(new RegExp(`^(mobile/|shared/|${COMMON})`)),
  // Two of them read the code of the others: the rules told to the users, and the texts to translate.
  sharedTests: isChanged(new RegExp(`^(shared/|frontend/|mobile/|backend/app/|${COMMON})`)),
};

// ----- The tests to run again, in TypeScript

const kept = join(git("rev-parse", "--path-format=absolute", "--git-common-dir"), "choosy-passed");
const started = Date.now();
const contents = new Map();
/** What a file holds now, or "gone". */
function contentOf(path) {
  if (!contents.has(path)) contents.set(path, existsSync(at(path)) ? hash(readFileSync(at(path))) : "gone");
  return contents.get(path);
}

let ts;
const surfaces = new Map();
/** What a file does when it is loaded, for a test that calls none of its functions: neither these, nor its types. */
function surfaceOf(path) {
  if (!surfaces.has(path)) surfaces.set(path, contentOf(path) === "gone" || !/\.tsx?$/.test(path) ? contentOf(path) : readSurface(path));
  return surfaces.get(path);
}
function readSurface(path) {
  ts ??= createRequire(import.meta.url)("typescript");
  const file = ts.createSourceFile(path, readFileSync(at(path), "utf8"), ts.ScriptTarget.Latest, true, path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const isFunction = (node) => node && (ts.isArrowFunction(node) || ts.isFunctionExpression(node));
  const waits = (node) =>
    ts.isFunctionDeclaration(node) ||
    ts.isInterfaceDeclaration(node) ||
    ts.isTypeAliasDeclaration(node) ||
    (ts.isImportDeclaration(node) && node.importClause) ||
    (ts.isVariableStatement(node) && node.declarationList.declarations.every((one) => isFunction(one.initializer)));
  return hash(...file.statements.filter((node) => !waits(node)).map((node) => node.getText(file)));
}

const versionsOf = (test) => join(kept, `${hash(test)}.json`);
function passedVersions(test) {
  try {
    return JSON.parse(readFileSync(versionsOf(test), "utf8")).filter((version) => version.at > started - KEPT_FOR);
  } catch {
    return [];
  }
}
/** For each file, its content, then its surface when that is all that matters. */
const isSame = ({ used, sometimes }) => Object.entries({ ...sometimes, ...used }).every(([path, [content, surface]]) => contentOf(path) === content || (surface && surfaceOf(path) === surface));

/** `calledIn`: the files loaded, and whether one of their functions was called. */
function keep(test, setting, calledIn) {
  const paths = Object.keys(calledIn);
  const others = passedVersions(test);
  // What a page shows may depend on the time that things take: what another run called counts too.
  const called = others.flatMap(({ used }) => Object.keys(used).filter((path) => used[path].length === 1));
  const sometimes = [...new Set(called)].filter((path) => !calledIn[path] && existsSync(at(path)));
  // Changed in the meantime: what ran is not what is there now.
  if ([...paths, ...sometimes].some((path) => !existsSync(at(path)) || statSync(at(path)).mtimeMs > started)) return;
  const version = {
    at: Date.now(),
    setting,
    used: Object.fromEntries(paths.map((path) => [path, calledIn[path] ? [contentOf(path)] : [contentOf(path), surfaceOf(path)]])),
    sometimes: Object.fromEntries(sometimes.map((path) => [path, [contentOf(path)]])),
  };
  const rest = others.filter((other) => other.setting !== setting || !isSame(other));
  mkdirSync(kept, { recursive: true });
  const file = versionsOf(test);
  writeFileSync(`${file}.${process.pid}`, JSON.stringify([version, ...rest].slice(0, VERSIONS)));
  renameSync(`${file}.${process.pid}`, file);
}

/** What every test of a package depends on. */
function settingOf(side) {
  const installed = [at("node_modules/.package-lock.json"), at("package-lock.json")].find((path) => existsSync(path));
  const files = globSync([`${side}/*.{json,js,ts}`, `${side}/src/test/**/*.{ts,tsx}`, "shared/package.json", "scripts/note-modules.cjs"], { cwd: ROOT }).sort();
  return hash(process.version, readFileSync(installed), ...files.flatMap((path) => [path, readFileSync(at(path))]));
}

/** The seconds that each suite takes to one process: what shares the processes between them. About right is enough. */
const WORK = { backend: 80, simulations: 35, frontend: 65, mobile: 30, shared: 5 };

const failureOf = (file) => file.message || file.assertionResults.flatMap((one) => one.failureMessages).join("\n\n");

/** The tests of a package, with Vitest or Jest, which say the same things in the same form. */
function testsOf(side, name, tool) {
  const every = globSync(`${side}/src/**/*.test.{ts,tsx}`, { cwd: ROOT }).sort();
  const setting = settingOf(side);
  // What a test reads by itself is not known: it always runs.
  const isRead = (path) => /node:fs|\/scripts\//.test(readFileSync(at(path), "utf8"));
  const chosen = options.all ? every : every.filter((test) => isRead(test) || !passedVersions(test).some((version) => version.setting === setting && isSame(version)));
  if (!chosen.length) return { name, skipped: `none of the ${every.length} files changed` };

  const notes = mkdtempSync(join(tmpdir(), "choosy-notes-"));
  const results = join(notes, "results.json");
  const paths = chosen.length === every.length ? [] : chosen.map(at);
  const commands = {
    vitest: (workers) => ["vitest", "run", `--maxWorkers=${workers}`, "--reporter=json", `--outputFile=${results}`, ...paths],
    jest: (workers) => ["jest", "--silent", `--maxWorkers=${workers}`, "--json", `--outputFile=${results}`, ...(paths.length ? ["--runTestsByPath", ...paths] : [])],
  };
  return {
    name,
    cwd: side,
    work: (WORK[side] * chosen.length) / every.length,
    command: commands[tool],
    env: options.all ? {} : { CHOOSY_NOTES: notes },
    read(code, output) {
      let found;
      try {
        found = JSON.parse(readFileSync(results, "utf8"));
      } catch {
        return { isFine: false, output };
      }
      const failed = found.testResults.filter((file) => file.status !== "passed");
      const names = new Set(failed.map((file) => file.name));
      for (const file of readdirSync(notes).filter((file) => file !== "results.json")) {
        const { test, used } = JSON.parse(readFileSync(join(notes, file), "utf8"));
        if (!names.has(at(test))) keep(test, setting, used);
      }
      rmSync(notes, { recursive: true });
      // The tests may pass and the program fail: an error that no test waited for.
      const isFine = code === 0 && found.success;
      return {
        isFine,
        says: `${found.numPassedTests} tests in ${chosen.length} of ${every.length} files`,
        output: failed.length ? failed.map((file) => `${file.name.slice(ROOT.length + 1)}\n${failureOf(file)}`).join("\n\n") : output,
      };
    },
  };
}

// ----- The parts

function python() {
  const mainFolder = resolve(git("rev-parse", "--path-format=absolute", "--git-common-dir"), "..");
  const given = options.python ?? process.env.CHOOSY_PYTHON;
  const found = (given ? [resolve(given)] : [at("backend/.venv/bin/python"), join(mainFolder, "backend/.venv/bin/python")]).find((path) => existsSync(path));
  // The folder of the programs of the environment is accepted too.
  return found && statSync(found).isDirectory() ? join(found, "python") : found;
}

function partsOfPython() {
  const parts = [];
  if (concerns.backend) {
    const program = python();
    if (!program) return [{ name: "backend", refused: "no Python: create backend/.venv (README.md, Checks), or give one with --python or $CHOOSY_PYTHON" }];
    // Slow, and left out by default: backend/README.md.
    const simulations = isChanged(/^backend\/(simulations\/|app\/core\/ranking|app\/services\/(rating|matchmaking)_service)/) ? ["-m", ""] : [];
    const tests = [...simulations, ...(options.all ? [] : ["--changed"])];
    parts.push(
      { name: "backend tests", cwd: "backend", work: WORK.backend + (simulations.length ? WORK.simulations : 0), command: () => [program, "-m", "pytest", "-q", "--no-header", "--disable-warnings", "--tb=short", ...tests], says: lastLine, env: (workers) => ({ PYTEST_XDIST_AUTO_NUM_WORKERS: workers }) },
      { name: "backend lint", cwd: "backend", command: () => [program, "-m", "ruff", "check", "."] },
      { name: "backend format", cwd: "backend", command: () => [program, "-m", "ruff", "format", "--check", "."] },
    );
  }
  if (concerns.rust) {
    const hasCargo = process.env.PATH.split(delimiter).some((folder) => existsSync(join(folder, "cargo")));
    if (hasCargo) {
      parts.push(
        { name: "rust format", cwd: "backend/native", command: () => ["cargo", "fmt", "--check"] },
        { name: "rust lint", cwd: "backend/native", command: () => ["cargo", "clippy", "--locked", "--release", "--", "-D", "warnings"] },
      );
    } else parts.push({ name: "rust", skipped: "not checked: cargo is not installed" });
  }
  return parts;
}
/** That of pytest: "12 passed, 920 deselected in 3.21s". */
const lastLine = (output) => output.trim().split("\n").at(-1).replace(/ in [\d.]+s.*$/, "").replaceAll("=", "").trim();

function partsOfTypeScript() {
  const cache = (name) => at(`node_modules/.cache/check/${name}`);
  const lint = (side, name) => ({ name: `${name} lint`, cwd: side, command: () => ["eslint", ".", "--cache", "--cache-strategy=content", `--cache-location=${cache(`eslint-${name}.json`)}`] });
  const types = (side, name, project = "tsconfig.json") => ({ name: `${name} types`, cwd: side, command: () => ["tsc", "--noEmit", "-p", project, "--incremental", "--tsBuildInfoFile", cache(`tsc-${name.replace(" ", "-")}.json`)] });
  const parts = [];
  if (concerns.site) parts.push(testsOf("frontend", "site tests", "vitest"));
  if (concerns.app) parts.push(testsOf("mobile", "app tests", "jest"));
  if (concerns.sharedTests) parts.push(testsOf("shared", "shared tests", "vitest"));
  if (concerns.site) parts.push(lint("frontend", "site"), types("frontend", "site"), { name: "site build", cwd: "frontend", command: () => ["vite", "build"] });
  if (concerns.app) parts.push(lint("mobile", "app"), types("mobile", "app"));
  if (concerns.shared) parts.push(lint("shared", "shared"), types("shared", "shared"), types("shared", "shared tests", "tsconfig.test.json"));
  if (parts.length && !existsSync(at("node_modules/.bin"))) return [{ name: "site, app, shared", refused: "nothing is installed: npm ci" }];
  return parts;
}

// ----- Run them side by side

let failures = 0;
const children = new Set();
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
  process.on(signal, () => {
    for (const child of children) child.kill();
    process.exit(1);
  });

/** A computer whose lid is closed sleeps, and the checks with it: without this, they would only seem slow. */
const TICK = 2000;
let awake = 0;
let asleep = 0;
let last = Date.now();
setInterval(() => {
  const passed = Date.now() - last;
  last += passed;
  awake += Math.min(passed, TICK);
  if (passed > 30_000) asleep += passed;
}, TICK).unref();

function tell(part, mark, says, ms) {
  console.log(`${mark} ${part.name.padEnd(18)}${ms === undefined ? "" : seconds(ms).padStart(7)}  ${says ?? ""}`.trimEnd());
}

function run(part, workers) {
  return new Promise((done) => {
    const from = Date.now();
    const [program, ...args] = part.command(workers);
    const env = { ...process.env, ...(typeof part.env === "function" ? part.env(workers) : part.env), PATH: `${at("node_modules/.bin")}${delimiter}${process.env.PATH}` };
    const child = spawn(program, args, { cwd: at(part.cwd), env, stdio: ["ignore", "pipe", "pipe"] });
    children.add(child);
    const awakeAtStart = awake;
    const watch = setInterval(() => awake - awakeAtStart > LONGEST && child.kill(), TICK);
    let output = "";
    for (const stream of [child.stdout, child.stderr]) stream.setEncoding("utf8").on("data", (text) => (output += text));
    const end = (code) => {
      clearInterval(watch);
      children.delete(child);
      const { isFine, says, output: shown } = part.read?.(code, output) ?? { isFine: code === 0, says: part.says?.(output), output };
      tell(part, isFine ? "✓" : "✗", says, Date.now() - from);
      if (!isFine) {
        failures++;
        console.log(`\n${shown.trim()}\n`);
      }
      done();
    };
    child.on("error", (error) => {
      output += error.message;
      end(1);
    }).on("close", (code) => {
      if (code === null) output += "\nStopped before its end.";
      end(code ?? 1);
    });
  });
}

const parts = [...(options["no-backend"] ? [] : partsOfPython()), ...partsOfTypeScript()];
if (!parts.length) console.log(`Nothing to check${changed?.length ? " in what changed" : `: nothing changed since ${options.since ?? "dev"}`}.`);
for (const part of parts) {
  if (part.skipped) tell(part, "-", part.skipped);
  if (part.refused) {
    failures++;
    tell(part, "✗", part.refused);
  }
}

const work = ({ work = 0 }) => work;
const waiting = parts.filter((part) => part.command).sort((a, b) => work(b) - work(a));
const whole = waiting.reduce((sum, part) => sum + work(part), 0);
/** The longest suites start together and end together, instead of the last one going on alone with a part of the computer. */
/** Some are left to the short ones, as the suite may turn out to have nothing to run again. */
const most = Math.max(1, WORKERS - Math.min(3, waiting.length - 1));
const placesOf = (part) => Math.min(most, Math.max(1, Math.round((WORKERS * work(part)) / Math.max(whole, 1))));
let free = WORKERS;
const running = new Set();
while (waiting.length || running.size) {
  const next = waiting.findIndex((part) => placesOf(part) <= free);
  if (next < 0 || !waiting.length) {
    await Promise.race(running);
    continue;
  }
  const [part] = waiting.splice(next, 1);
  const places = placesOf(part);
  free -= places;
  const one = run(part, places).then(() => {
    free += places;
    running.delete(one);
  });
  running.add(one);
}

if (changed === null ? !options.all : false) console.log("The branch dev is not here: everything was checked.");
if (concerns.backend && !options["no-backend"] && isChanged(/^backend\/(alembic|app\/models)\//)) console.log("Not checked here: the migrations, on PostgreSQL. The CI does it.");
if (parts.length) console.log(`${failures ? `${failures} failed` : "All fine"} in ${seconds(Date.now() - started)}${asleep ? `, of which the computer slept ${seconds(asleep)}` : ""}`);
process.exitCode = failures ? 1 : 0;
