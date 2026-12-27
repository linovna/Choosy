import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { AskReceived, InviteNews, Person } from "./api";
import { namesOf, tn } from "./format";
import { idsOf, isTired, lookedAt, useHomeMemory } from "./home-memory";
import { t } from "./i18n";
import { friendsQuery, useAsks, useInviteNews, useMe } from "./queries";

/** Someone who waits for me. All those of a kind make one. */
export type HomeNews = { ids: string[]; people: Person[]; picture: string | null } & (
  | { kind: "answer"; latest: InviteNews }
  | { kind: "request" }
  | { kind: "ask"; latest: AskReceived; count: number }
);

/** The rarest kind first; of each, the latest. */
export function newsOf(answers: InviteNews[], requests: Person[], asks: AskReceived[]): HomeNews[] {
  const [answer] = answers;
  const [ask] = asks;
  const news: HomeNews[] = [];
  if (answer) news.push({ kind: "answer", latest: answer, people: answer.people, picture: answer.picture_med, ids: idsOf(answers) });
  if (requests.length > 0) news.push({ kind: "request", people: requests, picture: null, ids: requests.map((p) => String(p.user_id)) });
  if (ask) news.push({ kind: "ask", latest: ask, count: asks.length, people: [...new Map(asks.map(({ sender }) => [sender.user_id, sender])).values()], picture: ask.picture_med, ids: asks.map(({ token }) => token) });
  return news;
}

/** What it says, and what a touch leads to. */
export function sayNews(news: HomeNews): { title: string; detail: string } {
  const { people } = news;
  const names = namesOf(people.map((p) => p.username));
  if (news.kind === "answer") return { title: tn(people.length, "{names} answered you", "{names} answered you", { names }), detail: t("Do you agree on {title}?", { title: news.latest.title }) };
  if (news.kind === "request") return people.length > 1 ? { title: t("{n} friend requests", { n: people.length }), detail: names } : { title: names, detail: t("Wants to be your friend") };
  return news.count > 1 ? { title: t("{n} to rank for your friends", { n: news.count }), detail: names } : { title: t("{name} asks you to rank", { name: names }), detail: news.latest.title };
}

/** Long enough to have been read, in ms. */
const READ = 1500;

/**
 * The one piece of news at the top of the home page. Seen on two visits without a touch, its kind waits for something newer. It is
 * chosen as one arrives, and nothing takes its place while one looks. `isShown`: the page is on screen.
 */
export function useHomeNews(isShown: boolean): { news: HomeNews | undefined; opened: () => void } {
  const { data: me } = useMe();
  const user = me?.user_id ?? 0;
  const isKnown = me !== undefined && !me.is_guest;
  const answers = useInviteNews();
  const { data: friends } = useQuery({ ...friendsQuery, enabled: isKnown });
  const asks = useAsks();
  const { looks } = useHomeMemory(user);
  const all = isKnown && friends && asks ? newsOf(answers, friends.received, asks.received) : undefined;
  const [kind, setKind] = useState<HomeNews["kind"] | null>();
  const isOver = kind === undefined || !isShown;
  const next = all?.find((news) => !isTired(looks[news.kind], news.ids))?.kind ?? null;
  if (all && isOver && next !== kind) setKind(next);

  const news = all?.find((one) => one.kind === kind);
  const ids = news?.ids.join();
  useEffect(() => {
    if (!isShown || !kind || !ids) return;
    const timer = setTimeout(() => lookedAt(user, kind, ids.split(",")), READ);
    return () => clearTimeout(timer);
  }, [isShown, kind, ids, user]);
  return { news, opened: () => news && lookedAt(user, news.kind, news.ids, true) };
}
