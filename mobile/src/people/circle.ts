import type { Person } from "@choosy/shared/api";
import { FRIEND_ORDERS, inOrder, type Friend, type FriendOrderName } from "@choosy/shared/friends";
import { t } from "@choosy/shared/i18n";
import { friendsQuery, friendTastesQuery, useInviteNews, useMe } from "@choosy/shared/queries";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

/** Someone in a list of my friends. */
export interface FriendLine {
  person: Person;
  /** What there is to say of them. */
  line: string;
  /** How much we agree, 0 to 1. */
  score: number | null;
  /** They answered this link of mine: how much we agree waits to be seen. */
  toReveal?: string;
}

/** My friends in an order, after those who answered my link. Undefined until it is known: they would change places under the finger. */
export function useFriendLines(order: FriendOrderName = "closest"): FriendLine[] | undefined {
  const { data: me } = useMe();
  const enabled = me !== undefined && !me.is_guest;
  const { data } = useQuery({ ...friendsQuery, enabled });
  const { data: tastes, isPending } = useQuery({ ...friendTastesQuery, enabled });
  const news = useInviteNews();
  return useMemo(() => {
    if (!data || isPending) return undefined;
    const answers = new Map<number, FriendLine>();
    for (const { people, token, title } of news)
      for (const person of people) if (!answers.has(person.user_id)) answers.set(person.user_id, { person, line: t("Answered you on {title}", { title }), score: null, toReveal: token });
    const tasteOf = new Map(tastes?.map((taste) => [taste.user_id, taste]));
    const friends = data.friends.filter((p) => !answers.has(p.user_id)).map((person): Friend => ({ ...person, taste: tasteOf.get(person.user_id) }));
    return [...answers.values(), ...inOrder(friends, order).map(({ friend, line }) => ({ person: friend, line, score: friend.taste?.compatibility ?? null }))];
  }, [data, isPending, tastes, news, order]);
}

export const ORDER_NAMES = Object.keys(FRIEND_ORDERS) as FriendOrderName[];
