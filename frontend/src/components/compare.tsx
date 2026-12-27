import { useQuery } from "@tanstack/react-query";
import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon } from "lucide-react";
import { useSearchParams } from "react-router";
import { Menu, MenuChoice, MenuContent, MenuRadioGroup, MenuTrigger } from "@/components/ui/menu";
import type { Playlist } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { plural } from "@choosy/shared/format";
import { friendRankingsQuery, groupsAboutQuery, playlistsQuery, useMe } from "@choosy/shared/queries";
import type { Move } from "@choosy/shared/ranking";
import { useSongs, useVersions, type Version } from "@choosy/shared/versions";

/** My own ranking of the music on the page, when the page shows that of someone else. */
export function useMine({ kind, deezer_id, role }: Playlist) {
  const { data } = useQuery(playlistsQuery);
  return role === "viewer" ? data?.find((p) => p.kind === kind && p.deezer_id === deezer_id) : undefined;
}

/** A music, and whose rankings of it are at hand. */
export interface Subject {
  /** The same object from one render to the next. */
  music: Pick<Playlist, "kind" | "deezer_id">;
  mine: Playlist | undefined;
  /** The ranking of someone else, when the page is about it. */
  theirs?: Playlist;
}

/** In the address, for a list alone. */
const NOBODY = "none";
const FRIENDS = "friends";

const paramOf = (key: Version["key"]) => (key === "us" ? FRIENDS : key.replace("person ", ""));
const whoseOf = ({ key, name }: Version) => (key === "me" ? "your" : key === "us" ? "your friends’" : key === "everyone" ? "everyone’s" : `${name}’s`);

/**
 * The ranking that a list is compared with. By itself: mine, next to that of anyone else. `with`, in the address, says another one,
 * or none.
 */
export function useRival({ music, mine, theirs }: Subject, shown: Version["key"]) {
  const asked = useSearchParams()[0].get("with");
  const isUsual = shown !== "me" && (mine?.nb_comparisons ?? 0) > 0;
  // The others are only asked for once one of them is wanted.
  const versions = useVersions(asked !== null && asked !== NOBODY ? music : undefined, mine, theirs);
  const other = versions.find((v) => paramOf(v.key) === asked && v.key !== shown && !v.isUnranked && !v.toReveal);
  const usual = isUsual ? { key: "me" as const, whose: "your", of: "you", source: { from: "playlist" as const, id: mine!.playlist_id } } : undefined;
  const version = asked === NOBODY ? undefined : other ? { ...other, whose: whoseOf(other), of: other.key === "us" ? "your friends" : other.key === "me" ? "you" : other.of } : usual;
  const { data, isError } = useSongs(version);
  // An extra: without it, the list is what it was.
  return version && !(isError && !data) ? { key: version.key, whose: version.whose, of: version.of, tracks: data } : undefined;
}

export type Rival = NonNullable<ReturnType<typeof useRival>>;

/** Says what a list is compared with, and changes it. */
export function ComparedWith({ subject, shown }: { subject: Subject; shown: Version["key"] }) {
  const [params, setParams] = useSearchParams();
  const rival = useRival(subject, shown);
  const choose = (key: string) => {
    const next = new URLSearchParams(params);
    next.set("with", key);
    setParams(next, { replace: true, preventScrollReset: true });
  };
  return (
    <Menu>
      <MenuTrigger className="-mx-1.5 -my-1 flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-foreground/15">
        <span className="min-w-0">
          {rival ? (
            <>
              Compared with <span className="font-semibold text-foreground">{rival.of}</span>
            </>
          ) : shown === "me" ? (
            "Compare"
          ) : (
            "Not compared"
          )}
        </span>
        <ChevronDownIcon className="size-4 shrink-0" aria-hidden />
      </MenuTrigger>
      <MenuContent align="start" className="max-h-80 w-60 overflow-y-auto">
        <MenuRadioGroup value={rival ? paramOf(rival.key) : NOBODY} onValueChange={(key) => choose(key as string)}>
          <Others subject={subject} shown={shown} />
          <MenuChoice value={NOBODY} detail="Only the ranking">
            Nobody
          </MenuChoice>
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

/** Drawn once the menu is open: only then are they asked for. */
function Others({ subject: { music, mine, theirs }, shown }: { subject: Subject; shown: Version["key"] }) {
  return useVersions(music, mine, theirs)
    .filter((v) => v.key !== shown && !v.isUnranked && !v.toReveal)
    .map(({ key, name, told }) => (
      <MenuChoice key={key} value={paramOf(key)} detail={told}>
        {name}
      </MenuChoice>
    ));
}

/** Whether there is anything to compare my ranking with. */
export function useHasOthers({ kind, deezer_id }: Subject["music"]) {
  const { data: me } = useMe();
  const { data: friends } = useQuery({ ...friendRankingsQuery(kind, deezer_id), enabled: me !== undefined && !me.is_guest });
  const { data: groups } = useQuery({ ...groupsAboutQuery(kind, deezer_id), enabled: me !== undefined });
  return kind === "album" || (friends?.length ?? 0) > 0 || (groups?.length ?? 0) > 0;
}

/** How many places a track is above or below where the other ranking has it. */
export function Moved({ move, whose }: { move: Move | undefined; whose: string }) {
  if (!move)
    return (
      <span className="text-muted-foreground" data-tip={`No place in ${whose} ranking yet`}>
        <span aria-hidden>–</span>
        <span className="sr-only">No place in {whose} ranking yet</span>
      </span>
    );
  const { place, up } = move;
  const words = up === 0 ? `The same place as in ${whose} ranking` : `${plural(Math.abs(up), "place")} ${up > 0 ? "higher" : "lower"} than in ${whose} ranking`;
  const Arrow = up > 0 ? ArrowUpIcon : ArrowDownIcon;
  return (
    <span
      className={cn("flex items-center justify-center gap-0.5 font-semibold", up > 0 ? "text-success" : up < 0 ? "text-destructive" : "text-muted-foreground")}
      data-tip={up === 0 ? words : `${words}, where it is number ${place}`}
    >
      {up === 0 ? (
        <span aria-hidden>=</span>
      ) : (
        <>
          <Arrow className="size-3.5" strokeWidth={3} aria-hidden />
          <span aria-hidden>{Math.abs(up)}</span>
        </>
      )}
      <span className="sr-only">{words}</span>
    </span>
  );
}
