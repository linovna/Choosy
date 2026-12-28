import { useQuery } from "@tanstack/react-query";
import { CheckIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/avatar";
import { SearchField } from "@/components/ui/search-field";
import type { Person } from "@choosy/shared/api";
import { calledLike, inOrder } from "@choosy/shared/friends";
import { t } from "@choosy/shared/i18n";
import { friendsQuery, friendTastesQuery } from "@choosy/shared/queries";
import { cn } from "@/lib/cn";

/** With fewer, all of them are in sight. */
const SEARCHED_FROM = 9;

/** My friends, the closest taste first. Undefined until it is known: they would change places under the pointer. `enabled`: not before it is needed. */
export function useClosestFriends(enabled = true): Person[] | undefined {
  const { data } = useQuery({ ...friendsQuery, enabled });
  const { data: tastes, isPending } = useQuery({ ...friendTastesQuery, enabled });
  return useMemo(() => {
    if (!data || isPending) return undefined;
    const tasteOf = new Map(tastes?.map((taste) => [taste.user_id, taste]));
    return inOrder(data.friends.map((f) => ({ ...f, taste: tasteOf.get(f.user_id) })), "closest").map(({ friend }) => friend);
  }, [data, tastes, isPending]);
}

interface FriendPickerProps {
  friends: Person[];
  chosen: Person[];
  onChange: (chosen: Person[]) => void;
  /** What there is to know of someone, under their name. */
  stateOf?: (friend: Person) => string | undefined;
  /** Shown, and not to be chosen again. */
  isOff?: (friend: Person) => boolean;
}

/** Faces to choose from. Many of them go on to the side, in two rows, and can be searched: the window keeps its height. */
export function FriendPicker({ friends, chosen, onChange, stateOf, isOff }: FriendPickerProps) {
  const [typed, setTyped] = useState("");
  const isMany = friends.length >= SEARCHED_FROM;
  const found = calledLike(friends, typed);
  const toggle = (friend: Person) => onChange(chosen.some((p) => p.user_id === friend.user_id) ? chosen.filter((p) => p.user_id !== friend.user_id) : [...chosen, friend]);
  return (
    <div className="relative flex flex-col gap-3">
      {isMany && <SearchField label={t("Search my friends")} placeholder={t("Name of a friend")} value={typed} onChange={setTyped} maxLength={50} autoComplete="off" />}
      <ul
        aria-label={t("Your friends")}
        className={cn("-mx-6 gap-y-2 px-4 py-1", isMany ? "grid auto-cols-[5.75rem] grid-flow-col grid-rows-2 content-start overflow-x-auto overscroll-x-contain" : "grid grid-cols-4", isMany && (stateOf ? "h-64" : "h-54"))}
      >
        {found.map((friend) => {
          const isChosen = chosen.some((p) => p.user_id === friend.user_id);
          const state = stateOf?.(friend);
          const off = isOff?.(friend) ?? false;
          return (
            <li key={friend.user_id} className="min-w-0">
              <button
                type="button"
                aria-pressed={isChosen}
                aria-label={state ? `${friend.username}, ${state}` : friend.username}
                disabled={off}
                onClick={() => toggle(friend)}
                className={cn("group flex w-full flex-col items-center rounded-2xl px-1 pt-2 transition-colors hover:not-disabled:bg-foreground/10", stateOf ? "h-30" : "h-24")}
              >
                <span className={cn("relative rounded-full transition", isChosen && "ring-3 ring-primary ring-offset-2 ring-offset-popover", off && "opacity-50")}>
                  <Avatar person={friend} className="size-14" />
                  {isChosen && (
                    <span className="absolute -right-1 -bottom-1 grid size-5.5 place-items-center rounded-full bg-primary text-primary-foreground">
                      <CheckIcon className="size-3.5" strokeWidth={3} aria-hidden />
                    </span>
                  )}
                </span>
                <span className="mt-2 w-full truncate text-center text-xs font-medium">{friend.username}</span>
                {state && <span className="line-clamp-2 w-full text-center text-xs leading-tight text-muted-foreground">{state}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {found.length === 0 && <p className="absolute inset-x-0 top-1/2 text-center text-muted-foreground">{t("Nobody by that name")}</p>}
    </div>
  );
}
