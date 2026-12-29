"""`pytest --changed` leaves out the tests that already passed on the same code.

While a test runs, what it reads is noted: the functions it calls, the routes it asks for, the files it opens. With what
these import, that is all that can change its result: it runs again when one of them is no longer the same. Most tests
go through the API, whose imports lead to the whole application: only the functions called tell them apart.

In doubt, everything runs: see `SHARED`. A test marked `whole` always runs. What passed is kept in the folder of git,
for all the branches and worktrees of this computer, during `DAYS`.
"""

import ast
import hashlib
import importlib.metadata
import inspect
import json
import os
import pickle
import sqlite3
import subprocess
import sys
import time
from collections.abc import Iterable, Iterator
from functools import cache
from pathlib import Path

import pytest

ROOT = Path(__file__).parents[1]
# What every test depends on, or what cannot be seen from Python.
SHARED = (
    "pyproject.toml",
    "requirements*.txt",
    "tests/conftest.py",
    "tests/only_changed.py",
    "app/main.py",
    "app/api/router.py",
    "app/api/v1/router.py",
    "app/api/v1/endpoints/__init__.py",
    "app/core/config.py",
    "app/db/*.py",
    "app/models/*.py",
    "app/assets/*",
    "alembic/**/*.py",
    "native/src/*.rs",
    "native/Cargo.*",
)
DAYS = 7
# A test is remembered on several versions of the code, as several sessions work on their own branch.
VERSIONS = 6
STARTED = time.time()
# Among those that sys.monitoring leaves to anyone: a profiler and a debugger have theirs.
TOOL = 4


def _hash(*texts: str | bytes) -> str:
    whole = hashlib.sha1()
    for text in texts:
        whole.update(text.encode() if isinstance(text, str) else text)
        whole.update(b"\0")
    return whole.hexdigest()[:16]


# ----- What the code says


FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)


class Module:
    """A file of Python, in parts: its functions, and all the rest, which runs when it is imported."""

    def __init__(self, path: str) -> None:
        tree = ast.parse((ROOT / path).read_bytes())
        self.imported = _imported_in([tree])
        # Name by name: where it comes from is a part of whoever uses it, so an import that nobody uses changes nothing.
        self._origins: dict[str, tuple[str, set[str]]] = {}
        for node in tree.body:
            if isinstance(node, ast.Import | ast.ImportFrom):
                origin = getattr(node, "module", "")
                files = _modules(node)
                for alias in node.names:
                    name = alias.asname or alias.name.split(".")[0]
                    self._origins[name] = (f"{name}={origin}.{alias.name}", files[alias.name])
        self.functions: dict[str, str] = {}
        self.used_by: dict[str, set[str]] = {}
        self._keep_functions(tree, "")
        rest = [node for node in tree.body if not isinstance(node, ast.Import | ast.ImportFrom)]
        # Without the functions that wait to be called: whoever calls one changes too.
        rest = [node for node in rest if not (isinstance(node, FUNCTIONS) and not node.decorator_list)]
        for node in [inner for outer in rest for inner in ast.walk(outer)]:
            if isinstance(node, FUNCTIONS):
                node.body = []
        self.rest = self._text(rest)
        self.used_at_import = self._files_behind(rest)

    def _keep_functions(self, node: ast.AST, inside: str) -> None:
        for child in ast.iter_child_nodes(node):
            if isinstance(child, FUNCTIONS):
                name = inside + child.name
                # The getter and the setter of a property have one name.
                self.functions[name] = _hash(self.functions.get(name, ""), self._text([child]))
                self.used_by[name] = self.used_by.get(name, set()) | self._files_behind([child])
            elif isinstance(child, ast.ClassDef):
                self._keep_functions(child, f"{inside}{child.name}.")
            else:
                self._keep_functions(child, inside)

    def _files_behind(self, nodes: list[ast.stmt]) -> set[str]:
        origins = {path for name in _names(nodes) if name in self._origins for path in self._origins[name][1]}
        return origins | _imported_in(nodes)

    def _text(self, nodes: list[ast.stmt]) -> str:
        origins = sorted(self._origins[name][0] for name in _names(nodes) if name in self._origins)
        return _hash(*(ast.dump(node) for node in nodes), *origins)


def _names(nodes: Iterable[ast.AST]) -> set[str]:
    return {node.id for outer in nodes for node in ast.walk(outer) if isinstance(node, ast.Name)}


def _imported_in(nodes: Iterable[ast.AST]) -> set[str]:
    inside = [node for outer in nodes for node in ast.walk(outer) if isinstance(node, ast.Import | ast.ImportFrom)]
    return {path for node in inside for paths in _modules(node).values() for path in paths}


def _modules(node: ast.Import | ast.ImportFrom) -> dict[str, set[str]]:
    """The files of this repository behind each name imported."""

    def file_of(module: str) -> set[str]:
        place = module.replace(".", "/")
        # The tests import one another without a package.
        found = (f"{place}.py", f"{place}/__init__.py", f"tests/{place}.py")
        return {path for path in found if (ROOT / path).is_file()}

    if isinstance(node, ast.Import):
        return {alias.name: file_of(alias.name) for alias in node.names}
    package = node.module or ""
    return {alias.name: file_of(f"{package}.{alias.name}") or file_of(package) for alias in node.names}


def module(path: str) -> Module | None:
    if path not in _read:
        _read[path] = _analysis_of(path) if (ROOT / path).is_file() else None
    return _read[path]


_read: dict[str, Module | None] = {}


def _analysis_of(path: str) -> Module:
    text = _hash((ROOT / path).read_bytes())
    kept = analysed()
    if path not in kept or kept[path][0] != text:
        kept[path] = (text, Module(path))
        kept["is new"] = True
    return kept[path][1]


# In this worktree, and not in git. Reading all the code again was a third of a run that has nothing to do.
ANALYSED = ROOT / ".pytest_cache" / "choosy-analysed"


@cache
def analysed() -> dict:
    """What each file said the last time. Nothing when the way to read them changed, or when a file came or went,
    as an import may then lead elsewhere."""
    folders = (ROOT / name for name in ("alembic", "app", "scripts", "simulations", "tests"))
    files = sorted(str(path) for folder in folders for path in folder.rglob("*.py"))
    reader = _hash(sys.version, Path(__file__).read_bytes(), *files)
    try:
        kept = pickle.loads(ANALYSED.read_bytes())
    except Exception:  # None yet, or cut short.
        kept = {}
    return kept if kept.get("reader") == reader else {"reader": reader}


def keep_analysed() -> None:
    if analysed().pop("is new", False):
        ANALYSED.parent.mkdir(exist_ok=True)
        part = ANALYSED.with_suffix(f".{os.getpid()}")
        part.write_bytes(pickle.dumps(analysed()))
        part.replace(ANALYSED)


@cache
def shared() -> str:
    files = sorted({path for pattern in SHARED for path in ROOT.glob(pattern) if path.is_file()})
    installed = sorted(f"{d.name}=={d.version}" for d in importlib.metadata.distributions())
    import choosy_native

    return _hash(
        sys.version,
        *installed,
        *(path.relative_to(ROOT).as_posix() for path in files),
        *(path.read_bytes() for path in files),
        *(path.read_bytes() for path in sorted(Path(choosy_native.__file__).parent.glob("*.so"))),
    )


@cache
def current(what: str) -> str | None:
    """What this is now, or None when it is gone. `what` is one of those that `needs_of` writes."""
    kind, _, name = what.partition(" ")
    if kind == "shared":
        return shared()
    if kind == "function":
        path, _, name = name.partition(":")
        code = module(path)
        return code and code.functions.get(name)
    if kind == "import":
        code = module(name)
        return code and code.rest
    try:
        if kind == "folder":
            return _hash(*sorted(file.name for file in (ROOT / name).iterdir() if file.name != "__pycache__"))
        return _hash((ROOT / name).read_bytes())
    except OSError:
        return None


@cache
def _made_from(path: str) -> frozenset[str]:
    """This file, and those that it uses to be imported: a constant made from another."""
    files, waiting = set(), [path]
    while waiting:
        file = waiting.pop()
        if file not in files and not _is_shared(file):
            files.add(file)
            waiting.extend(module(file).used_at_import)
    return frozenset(files)


@cache
def _is_shared(path: str) -> bool:
    return any(Path(path).match(pattern) for pattern in SHARED if "**" not in pattern)


Called = set[tuple[str, str]]


def needs_of(test_file: str, called: Called, called_at_start: Called, read: Iterable[str]) -> list[str]:
    def imported_for(called: Called) -> set[str]:
        used = {path for path, name in called for path in (path, *module(path).used_by.get(name, ()))}
        return {path for file in used for path in _made_from(file)}

    called = {(path, name) for path, name in called if not _is_shared(path)}
    imported = imported_for(called).union(*(_made_from(file) for file in (test_file, *module(test_file).imported)))
    # What the application calls to start only matters to who uses its file.
    start = {(path, name) for path, name in called_at_start if path in imported}
    imported |= imported_for(start)
    needs = {"shared", f"file {test_file}", *read, *(f"import {path}" for path in imported)}
    needs |= {f"function {path}:{name}" for path, name in called | start if name in module(path).functions}
    return sorted(f"{what} {current(what)}" for what in needs)


# ----- What a test reads


class Watch:
    """Notes what runs, at the cost of one call for each function and test."""

    def __init__(self) -> None:
        self.called: set[tuple[str, str]] = set()
        self.read: set[str] = set()
        self._is_on = False

    def start(self) -> None:
        monitoring = sys.monitoring
        monitoring.use_tool_id(TOOL, "choosy")
        monitoring.register_callback(TOOL, monitoring.events.PY_START, self._heard)
        monitoring.set_events(TOOL, monitoring.events.PY_START)
        sys.addaudithook(self._opened)
        self._is_on = True

    def stop(self) -> None:
        sys.monitoring.free_tool_id(TOOL)
        self._is_on = False

    def restart(self) -> None:
        self.called, self.read = set(), set()
        sys.monitoring.restart_events()

    def _heard(self, code, _offset):
        self.note(code)
        return sys.monitoring.DISABLE  # until the next `restart`

    def note(self, code) -> None:
        if path := _within(code.co_filename):
            self.called.add((path, code.co_qualname.partition(".<locals>")[0]))

    def _opened(self, event: str, args: tuple) -> None:
        if not self._is_on or event not in ("open", "os.scandir", "os.listdir") or not isinstance(args[0], str | Path):
            return
        # What is written is not read.
        if event == "open" and isinstance(args[1], str) and "r" not in args[1]:
            return
        path = _within(os.path.abspath(args[0]))
        if path and "__pycache__" not in path and not path.startswith("."):
            self.read.add(f"file {path}" if event == "open" else f"folder {path}")


def _within(path: str) -> str | None:
    root = f"{ROOT}/"
    return path[len(root) :] if path.startswith(root) else None


watch = Watch()
# From here, as this is imported before the application: what it calls to start is needed by all the tests.
if hasattr(sys, "monitoring"):
    watch.start()


# ----- What already passed


class Passed:
    """The tests that passed, each with what it needed."""

    def __init__(self) -> None:
        asked = ["git", "rev-parse", "--path-format=absolute", "--git-common-dir"]
        git = subprocess.run(asked, cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
        self._db = sqlite3.connect(Path(git) / "choosy-passed-tests.db", timeout=30)
        self._db.executescript(
            """
            CREATE TABLE IF NOT EXISTS needs (id INTEGER PRIMARY KEY, what TEXT UNIQUE);
            CREATE TABLE IF NOT EXISTS passed (test TEXT, at REAL, needs TEXT, PRIMARY KEY (test, needs));
            """
        )

    def known(self) -> tuple[set[str], set[str]]:
        """All the tests, and those that passed on this very code."""
        same = set()
        for i, need in self._db.execute("SELECT id, what FROM needs"):
            what, _, was = need.rpartition(" ")
            if current(what) == was:
                same.add(i)
        since = time.time() - DAYS * 86_400
        rows = self._db.execute("SELECT test, needs FROM passed WHERE at > ?", (since,)).fetchall()
        return {test for test, _ in rows}, {test for test, needs in rows if same.issuperset(json.loads(needs))}

    def add(self, passed: dict[str, list[str]]) -> None:
        now = time.time()
        with self._db as db:
            db.execute("BEGIN IMMEDIATE")
            every = {(need,) for needs in passed.values() for need in needs}
            db.executemany("INSERT OR IGNORE INTO needs (what) VALUES (?)", every)
            ids = {what: i for i, what in db.execute("SELECT id, what FROM needs")}
            rows = [(test, now, json.dumps(sorted(ids[need] for need in needs))) for test, needs in passed.items()]
            db.executemany("INSERT OR REPLACE INTO passed VALUES (?, ?, ?)", rows)
            db.execute(
                """DELETE FROM passed WHERE at < ? OR rowid IN (SELECT rowid FROM
                (SELECT rowid, row_number() OVER (PARTITION BY test ORDER BY at DESC) AS n FROM passed) WHERE n > ?)""",
                (now - DAYS * 86_400, VERSIONS),
            )
            db.execute("DELETE FROM needs WHERE id NOT IN (SELECT value FROM passed, json_each(passed.needs))")


@cache
def known() -> tuple[set[str], set[str]]:
    return Passed().known()


def has_few_left(has_simulations: bool) -> bool:
    every, unchanged = known()
    left = [test.partition("::")[0] for test in every - unchanged]
    # A test that plays simulations lasts as long as twenty others.
    return bool(every) and sum(20 if has_simulations and _simulates(file) else 1 for file in left) < 100


@cache
def _simulates(file: str) -> bool:
    code = module(file)
    return code is not None and any(path.startswith("simulations/") for path in code.imported)


def was_edited() -> bool:
    """Since the start: what ran may not be what is now in the files."""
    folders = (ROOT / name for name in ("app", "simulations", "scripts", "tests"))
    return any(path.stat().st_mtime > STARTED for folder in folders for path in folder.rglob("*.py"))


# ----- The tests to run


class OnlyChanged:
    """Added to pytest by conftest.py, in each process."""

    def __init__(self, config: pytest.Config) -> None:
        self._is_worker = hasattr(config, "workerinput")
        # The processes have to agree on what they run: the first one decides.
        self._unchanged = set(config.workerinput["unchanged"]) if self._is_worker else known()[1]
        self._passed: dict[str, list[str]] = {}
        self._failed: set[str] = set()
        self._left_out = 0
        self._caches = []

    @pytest.hookimpl(optionalhook=True)
    def pytest_configure_node(self, node) -> None:
        node.workerinput["unchanged"] = sorted(self._unchanged)

    @pytest.hookimpl(trylast=True)
    def pytest_collection_modifyitems(self, config, items) -> None:
        left_out = [i for i in items if i.nodeid in self._unchanged and not i.get_closest_marker("whole")]
        if left_out:
            self._left_out = len(left_out)
            config.hook.pytest_deselected(items=left_out)
            items[:] = [i for i in items if i not in set(left_out)]

    @pytest.hookimpl(tryfirst=True)
    def pytest_runtestloop(self, session) -> None:
        # Those of a file of tests only matter to it, and it is kept whole.
        of_app = [(path, name) for path, name in set(watch.called) if not path.startswith("tests/")]
        self._at_start = {(path, name) for path, name in of_app if name in module(path).functions}
        # What a function remembers would hide, from the next test, what it calls. The settings stay: they are `SHARED`.
        for name, imported in list(sys.modules.items()):
            if name.startswith("app.") and name != "app.core.config":
                own = [value for value in vars(imported).values() if getattr(value, "__module__", None) == name]
                self._caches += [value for value in own if hasattr(value, "cache_clear")]
        from fastapi.routing import APIRoute

        # A request may be refused before the function of its route is called.
        handle = APIRoute.handle

        def noted(route, *args):
            watch.note(inspect.unwrap(route.endpoint).__code__)
            return handle(route, *args)

        APIRoute.handle = noted

    @pytest.hookimpl(wrapper=True, tryfirst=True)
    def pytest_runtest_protocol(self, item) -> Iterator[None]:
        for kept in self._caches:
            kept.cache_clear()
        watch.restart()
        result = yield
        called, read = set(watch.called), set(watch.read)
        for fixtures in item._fixtureinfo.name2fixturedefs.values():
            for fixture in fixtures:
                of_fixture = getattr(fixture, "needed", ((), ()))
                called.update(of_fixture[0])
                read.update(of_fixture[1])
        if item.nodeid not in self._failed:
            file = item.nodeid.partition("::")[0]
            self._passed[item.nodeid] = needs_of(file, called, self._at_start, read)
        return result

    @pytest.hookimpl(wrapper=True)
    def pytest_fixture_setup(self, fixturedef) -> Iterator[None]:
        """What serves several tests only runs for the first: it is noted for the others."""
        if fixturedef.scope == "function":
            return (yield)
        called, read = watch.called, watch.read
        watch.restart()
        try:
            return (yield)
        finally:
            fixturedef.needed = watch.called, watch.read
            watch.called, watch.read = called | watch.called, read | watch.read

    def pytest_runtest_logreport(self, report) -> None:
        if report.failed:
            self._failed.add(report.nodeid)

    @pytest.hookimpl(optionalhook=True)
    def pytest_testnodedown(self, node) -> None:
        self._passed.update(getattr(node, "workeroutput", {}).get("passed", {}))

    @pytest.hookimpl(trylast=True)
    def pytest_sessionfinish(self, session, exitstatus) -> None:
        if self._is_worker:
            session.config.workeroutput["passed"] = self._passed
            return
        keep_analysed()
        if self._passed and not was_edited():
            Passed().add(self._passed)
        if exitstatus == pytest.ExitCode.NO_TESTS_COLLECTED:
            session.exitstatus = pytest.ExitCode.OK
