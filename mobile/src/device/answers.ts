import { ApiError } from "@choosy/shared/api";
import { hashKey, type Query, type QueryClient, type QueryKey } from "@tanstack/react-query";
import Constants from "expo-constants";
import { openDatabaseSync } from "expo-sqlite";
import { AppState } from "react-native";

/**
 * What the server answered lately, kept on the phone so that a screen opens on it at once, even without a network. One line for each
 * answer: a screen reads its own as it opens, however many there are, and only what changed is written.
 */
const db = openDatabaseSync("answers.db");
db.execSync("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; CREATE TABLE IF NOT EXISTS answer (key TEXT PRIMARY KEY, whose TEXT, at INTEGER, json TEXT); CREATE TABLE IF NOT EXISTS whose (id TEXT);");

const WEEK = 7 * 24 * 3600_000;
const MOST = 500;
/** Nothing is written while one plays or moves: only once nothing new has come for this long, in ms. */
const CALM = 4000;

/**
 * Whom the lines belong to. It changes with each person, so that a line written late never shows to the next one, and with each version of
 * the app, which may expect something else from the same answer.
 */
const version = Constants.expoConfig?.version ?? "";
let whose = db.getFirstSync<{ id: string }>("SELECT id FROM whose")?.id ?? "";
if (!whose.startsWith(`${version} `)) become();

function become() {
  whose = `${version} ${Date.now()}`;
  db.runSync("DELETE FROM whose");
  db.runSync("INSERT INTO whose VALUES (?)", whose);
}

const changed = new Set<Query>();
let calm: ReturnType<typeof setTimeout> | undefined;

/** Reads what is known of each query that `isKept` as soon as a screen asks for it, before it is drawn, and keeps what comes. */
export function keepAnswers(client: QueryClient, isKept: (key: QueryKey) => boolean, isLasting: (key: QueryKey) => boolean) {
  client.getQueryCache().subscribe((event) => {
    const { type, query } = event;
    if (!isKept(query.queryKey)) return;
    if (type === "added" && query.state.data === undefined) {
      const known = read(query.queryHash);
      // Shown at once, and asked again behind: much may have happened since.
      if (known) query.setState({ data: known.data, dataUpdatedAt: known.at, status: "success", isInvalidated: !isLasting(query.queryKey) });
    }
    if (type === "updated" && event.action.type === "success") {
      changed.add(query);
      clearTimeout(calm);
      calm = setTimeout(() => requestIdleCallback(writeOne), CALM);
    }
    // It is no longer there for me, or no longer at all.
    if (type === "updated" && event.action.type === "error" && event.action.error instanceof ApiError && [403, 404].includes(event.action.error.status)) forgetAnswer(query.queryKey);
  });
  AppState.addEventListener("change", (state) => {
    if (state === "active") return;
    writeAll();
    if (state === "background") tidy();
  });
}

function read(key: string): { data: unknown; at: number } | null {
  const line = db.getFirstSync<{ at: number; json: string }>("SELECT at, json FROM answer WHERE key = ? AND whose = ?", key, whose);
  return line && line.at > Date.now() - WEEK ? { data: JSON.parse(line.json), at: line.at } : null;
}

function write(query: Query) {
  changed.delete(query);
  const { data, dataUpdatedAt } = query.state;
  if (data === undefined) return;
  db.runAsync("INSERT OR REPLACE INTO answer VALUES (?, ?, ?, ?)", query.queryHash, whose, dataUpdatedAt, JSON.stringify(data)).catch(() => undefined);
}

/** One at a time: between two, a finger is answered. */
function writeOne() {
  const [query] = changed;
  if (!query) return;
  write(query);
  requestIdleCallback(writeOne);
}

/** The app may not come back. */
export function writeAll() {
  clearTimeout(calm);
  changed.forEach(write);
}

function tidy() {
  db.runAsync("DELETE FROM answer WHERE whose <> ? OR at < ? OR key NOT IN (SELECT key FROM answer ORDER BY at DESC LIMIT ?)", whose, Date.now() - WEEK, MOST).catch(() => undefined);
}

/** An answer and all those under it. */
export function forgetAnswer(about: QueryKey) {
  const start = hashKey(about).slice(0, -1);
  changed.forEach((query) => query.queryHash.startsWith(start) && changed.delete(query));
  db.runSync("DELETE FROM answer WHERE substr(key, 1, ?) = ?", start.length, start);
}

/** Someone else comes: nothing of whoever was here is left. */
export function forgetAnswers() {
  clearTimeout(calm);
  changed.clear();
  become();
  db.runSync("DELETE FROM answer");
}
