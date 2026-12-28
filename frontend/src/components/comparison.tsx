import { ChevronRightIcon } from "lucide-react";
import { useState, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { Avatar } from "@/components/avatar";
import { Cover } from "@/components/cover";
import { HOW_PATH, HowWord } from "@/components/how-link";
import { PlayableCover, PreviewButton } from "@/components/media";
import { buttonVariants } from "@/components/ui/button";
import type { ComparedTrack, Comparison, Compatibility, Person, Profile } from "@choosy/shared/api";
import { cn } from "@/lib/cn";
import { prediction, verdict } from "@choosy/shared/compatibility";
import { thumbnail } from "@choosy/shared/cover-size";
import { percent, tn } from "@choosy/shared/format";
import { player } from "@/lib/player";
import { t } from "@choosy/shared/i18n";
import { profilePath } from "@choosy/shared/profile-path";
import { useMe } from "@choosy/shared/queries";

/** The colour of each person, everywhere in a comparison. */
const MINE = "bg-line-1";
const THEIRS = "bg-line-2";
/** Standard deviations at the ends of the small scales. */
const REACH = 2.5;

/**
 * Where the header has no room for the score: the score, and the way to the rest.
 * The comparison is a tab of this page, which Back does not go through.
 */
export function CompatibilityPanel({ profile }: { profile: Profile }) {
  const { compatibility, user } = profile;
  if (!compatibility) return null;
  return (
    <section
      aria-label={t("Compatibility")}
      className="flex flex-col items-center justify-between gap-x-6 gap-y-5 rounded-3xl bg-card p-6 text-center sm:p-8 @lg:flex-row @lg:text-left @4xl/profile:hidden"
    >
      <div className="min-w-0 @lg:flex @lg:flex-wrap @lg:items-baseline @lg:gap-x-4">
        <p className="font-display text-7xl font-extrabold text-primary-text tabular-nums">{percent(compatibility.score)}</p>
        <p className="min-w-0 wrap-break-word text-muted-foreground">{t("compatible with {name}", { name: user.username })}</p>
      </div>
      <Link to={`${profilePath(user)}/compatibility`} replace preventScrollReset className={buttonVariants({ variant: "secondary" })}>
        {t("Compare everything")}
      </Link>
    </section>
  );
}

/** In the preview of someone: two of each. */
export function FewSongs({ compatibility: { both_love, disagreements }, name }: { compatibility: Compatibility; name: string }) {
  return (
    <>
      {both_love.length > 0 && <Songs title={t("You both love")} songs={both_love.slice(0, 2)} name={name} />}
      {disagreements.length > 0 && <Songs title={t("You disagree on")} songs={disagreements.slice(0, 2)} name={name} />}
    </>
  );
}

/** At the right of a wide profile, on every tab: the two of us, the score, and what it means. It leads to the whole comparison. */
export function CompatibilityCard({ compatibility, person }: { compatibility: Compatibility; person: Person }) {
  const { data: me } = useMe();
  const { score, is_sure, nb_tracks } = compatibility;
  return (
    <section
      aria-label={t("Score")}
      className="group relative hidden w-[25rem] shrink-0 rounded-3xl bg-card p-8 transition-colors hover:bg-elevated @4xl/profile:block @5xl/profile:w-[28rem]"
    >
      <div className="flex items-center justify-between gap-4">
        {/* As large as "100%" leaves room for the two faces. */}
        <p className="font-display text-[4.25rem] leading-none font-extrabold text-primary-text tabular-nums @5xl/profile:text-[5.25rem]">{percent(score)}</p>
        <div className="flex shrink-0 -space-x-4">
          {me && <Avatar person={me} className="size-16 ring-4 ring-card transition-shadow group-hover:ring-elevated" />}
          <Avatar person={person} className="size-16 ring-4 ring-card transition-shadow group-hover:ring-elevated" />
        </div>
      </div>
      <h2 className="mt-4 text-2xl">
        <Link to={`${profilePath(person)}/compatibility`} replace preventScrollReset data-tip={t("Compare everything")} className="after:absolute after:inset-0 after:rounded-3xl">
          {verdict(score)}
          <ChevronRightIcon className="ml-1 inline size-5 text-muted-foreground transition group-hover:translate-x-1 group-hover:text-foreground" aria-hidden />
        </Link>
      </h2>
      <p className="mt-1.5 text-sm text-balance text-muted-foreground">
        {prediction(score)} <From count={nb_tracks} isSure={is_sure} />
      </p>
    </section>
  );
}

/** The whole comparison with someone, from the score to each song. */
export function ComparisonView({ comparison, person }: { comparison: Comparison; person: Person }) {
  const { tracks, rankings } = comparison;
  const name = person.username;
  const byId = new Map(tracks.map((song) => [song.track.track_id, song]));
  const songs = (ids: number[]) => ids.flatMap((id) => byId.get(id) ?? []);
  const lists = [
    { title: t("You both love"), songs: songs(comparison.both_love) },
    { title: t("You disagree on"), songs: songs(comparison.disagreements) },
  ].filter((list) => list.songs.length > 0);
  const start = lists[0]?.songs[0] ?? tracks[0];
  return (
    <div className="@container flex flex-col gap-14">
      <Score comparison={comparison} person={person} />
      {lists.length > 0 && (
        <section aria-label={t("Song by song")}>
          <Heading title={t("Song by song")}>
            <Legend name={name} />
          </Heading>
          {/* Alone, a list takes the whole width. */}
          <div className={cn("grid grid-cols-1 gap-x-12 gap-y-10 rounded-3xl bg-card p-5 sm:p-8", lists.length > 1 && "@2xl:grid-cols-2")}>
            {lists.map((list) => (
              <Songs key={list.title} {...list} name={name} limit={5} />
            ))}
          </div>
        </section>
      )}
      {start && <TasteMap tracks={tracks} start={start} name={name} />}
      <Rankings rankings={rankings} name={name} />
    </div>
  );
}

/** What explains a section goes right under its title: at the other end of a wide screen, nothing would link them. */
function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6">
      <h2 className="text-2xl">{title}</h2>
      {children && <div className="mt-2">{children}</div>}
    </div>
  );
}

/** What the score comes from. Above the link of the whole card, where there is one. */
function From({ count, isSure }: { count: number; isSure: boolean }) {
  const how = (words: ReactNode) => (
    <span className="relative">
      <HowWord to={`${HOW_PATH}#friends`}>{words}</HowWord>
    </span>
  );
  return isSure
    ? tn(count, "From <how>{n} song in common</how>.", "From <how>{n} songs in common</how>.", { how })
    : tn(count, "An early guess, from <how>{n} song in common</how>.", "An early guess, from <how>{n} songs in common</how>.", { how });
}

/** Where the header has no room for the score. */
function Score({ comparison: { score, is_sure, tracks }, person }: { comparison: Comparison; person: Person }) {
  const { data: me } = useMe();
  return (
    <section aria-label={t("Score")} className="flex flex-col items-center text-center @4xl/profile:hidden">
      <div className="flex -space-x-5">
        {me && <Avatar person={me} className="size-20 ring-4 ring-page sm:size-24" />}
        <Avatar person={person} className="size-20 ring-4 ring-page sm:size-24" />
      </div>
      <p className="mt-4 font-display text-8xl font-extrabold text-primary-text tabular-nums sm:text-9xl">{percent(score)}</p>
      <h2 className="mt-1 text-3xl">{verdict(score)}</h2>
      <p className="mt-3 text-balance text-muted-foreground">
        {prediction(score)} <From count={tracks.length} isSure={is_sure} />
      </p>
    </section>
  );
}

export function Songs({ title, songs, name, limit = songs.length }: { title: string; songs: ComparedTrack[]; name: string; limit?: number }) {
  const [all, setAll] = useState(false);
  return (
    <section aria-label={title} className="min-w-0">
      <h3 className="mb-4 font-sans text-base font-semibold tracking-normal">{title}</h3>
      <ul className="space-y-4">
        {songs.slice(0, all ? undefined : limit).map((song) => (
          <li key={song.track.track_id} className="flex items-center gap-3">
            <Cover src={thumbnail(song.track.cover_url)} className="size-12 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="truncate font-medium" data-tip={`${song.track.title}, ${song.track.artist}`}>
                {song.track.title}
              </p>
              <Places song={song} name={name} />
              <Gauge song={song} />
            </div>
            <PreviewButton trackId={song.track.track_id} title={song.track.title} url={song.track.preview_url} />
          </li>
        ))}
      </ul>
      {songs.length > limit && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          aria-expanded={all}
          className="mt-4 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          {all ? t("Show less") : t("Show all {n}", { n: songs.length })}
        </button>
      )}
    </section>
  );
}

/** Whoever places it higher comes first, to see at once who loves it more. */
function Places({ song, name }: { song: ComparedTrack; name: string }) {
  const places = { name, mine: song.my_place, theirs: song.their_place, n: song.nb_compared };
  return (
    <p className="truncate text-sm text-muted-foreground">
      {song.their_place < song.my_place ? t("{name} #{theirs}, You #{mine} of {n}", places) : t("You #{mine}, {name} #{theirs} of {n}", places)}
    </p>
  );
}

/** How far from ordinary each one finds it: the middle is ordinary, the right is loved. */
function Gauge({ song }: { song: ComparedTrack }) {
  const at = (love: number) => 50 + (50 * Math.max(-REACH, Math.min(REACH, love))) / REACH;
  const mine = at(song.my_love);
  const theirs = at(song.their_love);
  return (
    <div className="@container relative mx-1.5 mt-2 h-3" aria-hidden>
      <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-elevated" />
      {/* The middle. On a short line, it only crowds the two dots. */}
      <div className="absolute top-0 left-1/2 hidden h-full w-0.5 -translate-x-1/2 rounded-full bg-elevated @min-[14rem]:block" />
      <div className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-foreground/40" style={{ left: `${Math.min(mine, theirs)}%`, width: `${Math.abs(mine - theirs)}%` }} />
      <span className={cn("absolute size-3 -translate-x-1/2 rounded-full ring-2 ring-page", THEIRS)} style={{ left: `${theirs}%` }} />
      <span className={cn("absolute size-3 -translate-x-1/2 rounded-full ring-2 ring-page", MINE)} style={{ left: `${mine}%` }} />
    </div>
  );
}

function Legend({ name }: { name: string }) {
  return (
    <p className="flex items-center gap-4 text-sm text-muted-foreground">
      {[
        { who: t("You"), colour: MINE },
        { who: name, colour: THEIRS },
      ].map(({ who, colour }) => (
        <span key={who} className="flex items-center gap-2">
          <span className={cn("size-3 rounded-full", colour)} aria-hidden /> {who}
        </span>
      ))}
    </p>
  );
}

/**
 * Every song in common, placed by how much each one loves it. The lists under it say the same in words, so the keyboard and
 * the screen readers skip it.
 */
function TasteMap({ tracks, start, name }: { tracks: ComparedTrack[]; start: ComparedTrack; name: string }) {
  const [pointed, setPointed] = useState(start);
  // Everything fits, with room for the words in the corners, and zero stays in the middle.
  const reach = 1.25 * Math.max(1.5, ...tracks.flatMap((song) => [Math.abs(song.my_love), Math.abs(song.their_love)]));
  const at = (love: number) => 50 + (50 * love) / reach;

  const nearest = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (100 * (event.clientX - box.left)) / box.width;
    const y = (100 * (box.bottom - event.clientY)) / box.height;
    const distance = (song: ComparedTrack) => Math.hypot(at(song.my_love) - x, at(song.their_love) - y);
    return tracks.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  };
  return (
    <section aria-label={t("Map of your tastes")}>
      <Heading title={t("Map of your tastes")}>
        <p className="text-sm text-balance text-muted-foreground">{t("Each dot is a song. The closer to the dashed line, the more you agree on it.")}</p>
      </Heading>
      {/* With these shares, the cover of the song makes its card about as high as the map. */}
      <div className="grid grid-cols-1 gap-6 @2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="pb-7 pl-7" aria-hidden>
          <div
            className="relative aspect-square cursor-pointer touch-pan-y rounded-2xl bg-card"
            onPointerMove={(e) => setPointed(nearest(e))}
            onPointerDown={(e) => setPointed(nearest(e))}
            onClick={() => player.toggle(pointed.track.track_id, pointed.track.preview_url)}
          >
            <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" preserveAspectRatio="none">
              <path d="M50 0V100M0 50H100" vectorEffect="non-scaling-stroke" className="stroke-foreground/15" />
              <path d="M0 100L100 0" vectorEffect="non-scaling-stroke" strokeDasharray="4 5" className="stroke-foreground/25" />
            </svg>
            <Corner className="top-3 right-3 text-right">{t("You both love // in a corner")}</Corner>
            <Corner className="top-3 left-3">{t("{name} loves", { name })}</Corner>
            <Corner className="right-3 bottom-3 text-right">{t("You love")}</Corner>
            <Corner className="bottom-3 left-3">{t("Neither of you")}</Corner>
            {tracks.map((song) => (
              <span
                key={song.track.track_id}
                className={cn(
                  "absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-card transition-transform",
                  song === pointed ? "z-10 scale-175 bg-foreground" : song.my_love - song.their_love > 1 ? MINE : song.their_love - song.my_love > 1 ? THEIRS : "bg-muted-foreground",
                )}
                style={{ left: `${at(song.my_love)}%`, bottom: `${at(song.their_love)}%` }}
              />
            ))}
            <p className="absolute inset-x-0 top-full mt-2 text-center text-sm text-muted-foreground">{t("How much you love it →")}</p>
            <p className="absolute top-0 right-full mr-2 flex h-full rotate-180 items-center justify-center overflow-hidden text-sm whitespace-nowrap text-muted-foreground [writing-mode:vertical-rl]">
              {t("How much {name} loves it →", { name })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-5 rounded-2xl bg-card p-5 @2xl:mb-7 @2xl:flex-col @2xl:items-stretch @2xl:justify-between @2xl:gap-4 @2xl:p-6">
          <div className="w-28 shrink-0 @2xl:w-full">
            <PlayableCover track={pointed.track} />
          </div>
          <div className="min-w-0 flex-1 @2xl:flex-none">
            <p className="truncate font-display text-xl font-extrabold">{pointed.track.title}</p>
            <p className="truncate text-sm text-muted-foreground">{pointed.track.artist}</p>
            <Places song={pointed} name={name} />
            <Gauge song={pointed} />
          </div>
        </div>
      </div>
    </section>
  );
}

function Corner({ className, children }: { className: string; children: ReactNode }) {
  return <span className={cn("pointer-events-none absolute max-w-[45%] truncate text-sm font-semibold text-muted-foreground", className)}>{children}</span>;
}

/** The closest tastes first. */
function Rankings({ rankings, name }: { rankings: Comparison["rankings"]; name: string }) {
  const albums = rankings.some((r) => r.kind === "album");
  return (
    <section aria-label={t("Album by album")}>
      <Heading title={albums ? t("Album by album") : t("Playlist by playlist")}>
        <p className="text-sm text-balance text-muted-foreground">
          {albums
            ? t("How close your two rankings of each album are, and the song each of you put first.")
            : t("How close your two rankings of each playlist are, and the song each of you put first.")}
        </p>
      </Heading>
      <ul className={cn("grid grid-cols-1 gap-3", rankings.length > 1 && "@3xl:grid-cols-2")}>
        {rankings.map((r) => (
          <li key={r.their_playlist_id} className="relative flex items-center gap-4 rounded-2xl bg-card p-3 pr-5 transition-colors hover:bg-elevated sm:gap-5">
            <Cover src={thumbnail(r.picture_med)} className="size-16 shrink-0 rounded-xl sm:size-20" />
            <div className="min-w-0 flex-1">
              <Link to={`/playlists/${r.their_playlist_id}`} className="block truncate font-semibold after:absolute after:inset-0 after:rounded-2xl">
                {r.title}
              </Link>
              {r.my_first.track_id === r.their_first.track_id ? (
                <p className="truncate text-sm text-muted-foreground">{t("#1 for both of you: {title}", { title: r.my_first.title })}</p>
              ) : (
                <>
                  <Favourite colour={MINE}>{t("Your #1: {title}", { title: r.my_first.title })}</Favourite>
                  <Favourite colour={THEIRS}>
                    {t("{name}’s #1: {title}", { name, title: r.their_first.title })}
                  </Favourite>
                </>
              )}
            </div>
            <p className="font-display text-3xl font-extrabold tabular-nums" data-tip={prediction(r.score)}>
              {percent(r.score)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Favourite({ colour, children }: { colour: string; children: ReactNode }) {
  return (
    <p className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
      <span className={cn("size-2 shrink-0 rounded-full", colour)} aria-hidden />
      <span className="truncate">{children}</span>
    </p>
  );
}
