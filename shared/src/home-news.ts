import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { AskReceived, GroupInvited, InviteNews, Person } from "./api";
import { namesOf, tn } from "./format";
import { idsOf, isTired, lookedAt, useHomeMemory } from "./home-memory";
import { t } from "./i18n";
import { friendsQuery, useAsks, useGroupInvites, useInviteNews, useMe } from "./queries";
import { titleNewSkins, useNewSkins } from "./wardrobe";

/** Someone who waits for me, or skins that I won. All those of a kind make one. */
export type HomeNews = { ids: string[]; people: Person[]; picture: string | null } & (
  | { kind: "answer"; latest: InviteNews }
  | { kind: "request" }
  | { kind: "invite"; latest: GroupInvited; count: number }
  | { kind: "ask"; latest: AskReceived; count: number }
  | { kind: "skin"; names: string[] }
);

/** Those who ask something of me, each once. */
export const sendersOf = (all: { sender: Person }[]): Person[] => [...new Map(all.map(({ sender }) => [sender.user_id, sender])).values()];

/** The rarest kind first; of each, the latest. Those who wait for me come before what I won, which waits for nobody. */
export function newsOf(answers: InviteNews[], requests: Person[], invites: GroupInvited[], asks: AskReceived[], skins: string[] = []): HomeNews[] {
  const [answer] = answers;
  const [invite] = invites;
  const [ask] = asks;
  const news: HomeNews[] = [];
  if (answer) news.push({ kind: "answer", latest: answer, people: answer.people, picture: answer.picture_med, ids: idsOf(answers) });
  if (requests.length > 0) news.push({ kind: "request", people: requests, picture: null, ids: requests.map((p) => String(p.user_id)) });
  if (invite) news.push({ kind: "invite", latest: invite, count: invites.length, people: sendersOf(invites), picture: null, ids: invites.map(({ group }) => group.code) });
  if (ask) news.push({ kind: "ask", latest: ask, count: asks.length, people: sendersOf(asks), picture: ask.picture_med, ids: asks.map(({ token }) => token) });
  if (skins.length > 0) news.push({ kind: "skin", names: skins, people: [], picture: null, ids: skins });
  return news;
}

/** What it says, and what a touch leads to. */
export function sayNews(news: HomeNews): { title: string; detail?: string } {
  if (news.kind === "skin") return titleNewSkins(news.names);
  const { people } = news;
  const names = namesOf(people.map((p) => p.username));
  if (news.kind === "answer") return { title: tn(people.length, "{names} answered you", "{names} answered you", { names }), detail: t("Do you agree on {title}?", { title: news.latest.title }) };
  if (news.kind === "request") return people.length > 1 ? { title: t("{n} friend requests", { n: people.length }), detail: names } : { title: names, detail: t("Wants to be your friend") };
  if (news.kind === "invite") return news.count > 1 ? { title: t("{n} groups invite you", { n: news.count }), detail: names } : { title: names, detail: t("Invites you to {group}", { group: news.latest.group.name }) };
  return news.count > 1 ? { title: t("{n} to rank for your friends", { n: news.count }), detail: names } : { title: t("{name} asks you to rank", { name: names }), detail: news.latest.title };
}

/** Long enough to have been read, in ms. */
const READ = 1500;

/**
 * The one piece of news at the top of the home page. Seen on two visits without a touch, its kind waits for something newer. It is
 * chosen as one arrives, and nothing takes its place while one looks. `isShown`: the page is on screen.
 * `celebrated`: the skins that have a moment of their own on this visit, not to be said twice at once.
 */
export function useHomeNews(isShown: boolean, celebrated: string[] = []): { news: HomeNews | undefined; opened: () => void } {
  const { data: me } = useMe();
  const user = me?.user_id ?? 0;
  const isKnown = me !== undefined && !me.is_guest;
  const answers = useInviteNews();
  const { data: friends } = useQuery({ ...friendsQuery, enabled: isKnown });
  const invites = useGroupInvites();
  const asks = useAsks();
  const { looks } = useHomeMemory(user);
  const { names, isAsking } = useNewSkins({ isOnlyTold: true });
  const skins = names.filter((name) => !celebrated.includes(name));
  // A guest has no friend, but wins skins.
  const all = me?.is_guest ? newsOf([], [], [], [], skins) : isKnown && friends && invites && asks ? newsOf(answers, friends.received, invites, asks.received, skins) : undefined;
  const [kind, setKind] = useState<HomeNews["kind"] | null>();
  const isOver = kind === undefined || !isShown;
  const next = all?.find((news) => !isTired(looks[news.kind], news.ids))?.kind ?? (isAsking ? undefined : null);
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
