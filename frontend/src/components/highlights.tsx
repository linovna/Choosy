import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { DuelIcon } from "@/components/brand";
import { Cover } from "@/components/cover";
import { Faces } from "@/components/faces";
import { Skeleton } from "@/components/feedback";
import { Halo } from "@/components/halo";
import { Button, buttonVariants } from "@/components/ui/button";
import type { FeaturedMusic, Final, FriendActivity } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { challengersOf, describe, invitationTo } from "@choosy/shared/final";
import { thumbnail } from "@choosy/shared/cover-size";
import { tn } from "@choosy/shared/format";
import { t } from "@choosy/shared/i18n";
import { useMyAlbum } from "@/lib/use-my-album";
import { albumQuery, tracksQuery } from "@choosy/shared/queries";
import { useWeeklyAlbum } from "@choosy/shared/weekly-album";

interface HighlightsProps {
  /** A final already played, that new songs want to enter. */
  challenged: Final | undefined;
  /** The covers of the mix, when something else has its place. */
  mix: string[] | undefined;
  friends: FriendActivity[] | undefined;
  /** The album of the week has the whole place next to the first thing to do. */
  isAlone: boolean;
}

/** What happens now, next to the first thing to do: two at most, and always the album of the week. */
export function Highlights({ challenged, mix, friends, isAlone }: HighlightsProps) {
  const { album, isPending } = useWeeklyAlbum();
  return (
    <div className={cn("grid gap-4", !isAlone && "sm:max-xl:grid-cols-2")}>
      {challenged && <Challengers final={challenged} />}
      {mix && <SmallMix covers={mix} />}
      {album ? <WeeklyAlbum album={album} friends={friends} isAlone={isAlone} /> : isPending && <Skeleton className={cn("h-36 rounded-3xl sm:h-38", isAlone && "md:h-auto")} />}
    </div>
  );
}

interface HighlightProps {
  label: string;
  title: string;
  /** Its colours fill the card. */
  picture: string | null | undefined;
  art: ReactNode;
  detail: ReactNode;
  action: ReactNode;
}

/** Alone on a wide line, it is laid out as the card above it: the words first, large, then the covers on the right. */
const WIDE = "max-md:@lg/highlight:flex-row-reverse max-md:@lg/highlight:gap-6 max-md:@lg/highlight:p-9";

function Highlight({ label, title, picture, art, detail, action }: HighlightProps) {
  return (
    <div className="@container/highlight grid">
      <section aria-label={label} className={cn("relative isolate flex items-center gap-4 overflow-hidden rounded-3xl bg-card p-4 sm:gap-5 sm:p-5 xl:gap-4", WIDE)}>
        <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden>
          <Halo src={picture} opacity={0.5} className="saturate-150" />
        </div>
        {art}
        <div className="min-w-0 flex-1">
          {title !== label && <p className="truncate text-sm font-semibold text-foreground/75">{label}</p>}
          <h2 className="line-clamp-2 text-xl leading-tight sm:text-2xl max-md:@lg/highlight:text-4xl">{title}</h2>
          <div className="mt-1 line-clamp-2 text-sm text-foreground/75">{detail}</div>
          <div className="mt-3 max-md:@lg/highlight:mt-5">{action}</div>
        </div>
      </section>
    </div>
  );
}

function Pile({ covers }: { covers: (string | null)[] }) {
  return (
    <div className="flex shrink-0" aria-hidden>
      {covers.slice(0, 3).map((src, i) => (
        <div key={i} className="relative not-first:-ml-14 sm:not-first:-ml-18" style={{ zIndex: -i }}>
          <Cover src={thumbnail(src)} className="size-20 rounded-xl shadow-2xl sm:size-24" />
        </div>
      ))}
    </div>
  );
}

function Challengers({ final }: { final: Final }) {
  const covers = challengersOf(final).map((f) => f.track.cover_url);
  return (
    <Highlight
      label={t("The final")}
      title={covers.length === 1 ? t("A new challenger") : t("New challengers")}
      picture={thumbnail(covers[0] ?? null)}
      art={<Pile covers={covers} />}
      detail={describe(final)}
      action={
        <Link to="/final" state={{ from: "/" }} aria-label={invitationTo(final)} className={buttonVariants({ variant: "light" })}>
          <DuelIcon className="size-6" /> {t("Play // the final")}
        </Link>
      }
    />
  );
}

function SmallMix({ covers }: { covers: string[] }) {
  return (
    <Highlight
      label={t("Your mix")}
      title={t("Your mix")}
      picture={thumbnail(covers[0] ?? null)}
      art={<Pile covers={covers} />}
      detail={t("Duels from all your music")}
      action={
        <Link to="/mix" viewTransition state={{ from: "/" }} aria-label={t("Start your mix")} className={buttonVariants({ variant: "light" })}>
          <DuelIcon className="size-6" /> {t("Start")}
        </Link>
      }
    />
  );
}

const strong = (title: ReactNode) => <span className="font-semibold text-foreground">{title}</span>;

/** A rendezvous: everyone ranks the same album, then looks at what the others think. */
function WeeklyAlbum({ album, friends, isAlone }: { album: FeaturedMusic; friends: FriendActivity[] | undefined; isAlone: boolean }) {
  const { mine, start, isStarting } = useMyAlbum(album.album_id);
  const isRanked = mine !== undefined && mine.placement_progress >= 0.5;
  const { data: ofAll } = useQuery({ ...albumQuery(album.album_id), enabled: isRanked, retry: false });
  const { data: rows } = useQuery({ ...tracksQuery(mine?.playlist_id ?? 0), enabled: isRanked });
  const favourite = rows?.[0]?.track.title;
  const theirs = ofAll?.tracks[0]?.score != null ? ofAll.tracks[0].track.title : undefined;
  const ranked = friends?.find((f) => f.kind === "album" && f.deezer_id === album.album_id);
  return (
    <Highlight
      label={t("Album of the week")}
      title={album.title}
      picture={thumbnail(album.cover_url)}
      art={<Cover src={album.cover_url} className={cn("size-24 shadow-2xl sm:size-28 max-md:@lg/highlight:size-40", isAlone && "md:size-36 lg:size-40 xl:size-44")} />}
      detail={
        isRanked && favourite && theirs ? (
          <>
            <span className="block truncate">{t("Your favourite: <b>{title}</b>", { title: favourite, b: strong })}</span>
            <span className="block truncate">{t("Everyone’s: <b>{title}</b>", { title: theirs, b: strong })}</span>
          </>
        ) : ranked ? (
          <Faces people={ranked.friends}>{ranked.nb_friends === 1 ? t("{name} ranked it", { name: ranked.friends[0]!.username }) : tn(ranked.nb_friends, "{n} friend ranked it", "{n} friends ranked it")}</Faces>
        ) : isRanked ? (
          t("A new one comes on Monday.")
        ) : (
          t("{artist}, until Sunday", { artist: album.artist })
        )
      }
      action={
        isRanked ? (
          <Link to={`/albums/${album.album_id}`} className={buttonVariants({ variant: "secondary" })}>
            {t("What everyone thinks")}
          </Link>
        ) : (
          <Button variant="light" busy={isStarting} onClick={start}>
            {!isStarting && <DuelIcon className="size-6" />} {mine && mine.nb_comparisons > 0 ? t("Keep ranking") : t("Rank it")}
          </Button>
        )
      }
    />
  );
}
