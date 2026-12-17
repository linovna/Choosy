import { ChevronRightIcon } from "lucide-react";
import { useState, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { Avatar, profilePath } from "@/components/avatar";
import { Cover } from "@/components/cover";
import { HOW_PATH, HowWord } from "@/components/how-link";
import { PlayableCover, PreviewButton } from "@/components/media";
import { buttonVariants } from "@/components/ui/button";
import type { ComparedTrack, Comparison, Compatibility, Person, Profile } from "@/lib/api";
import { cn } from "@/lib/cn";
import { prediction, verdict } from "@/lib/compatibility";
import { thumbnail } from "@/lib/cover-size";
import { percent, plural } from "@/lib/format";
import { player } from "@/lib/player";
import { useMe } from "@/lib/queries";

/** The colour of each person, everywhere in a comparison. */
const MINE = "bg-line-1";
const THEIRS = "bg-line-2";
/** Standard deviations at the ends of the small scales. */
const REACH = 2.5;

/**
 * The score, a few songs, and the way to the rest. Or what it takes to have a score. On a wide profile, the header already has the
 * score. The comparison is a tab of this page, which Back does not go through.
 */
export function CompatibilityPanel({ profile }: { profile: Profile }) {
  const { compatibility, user } = profile;
  if (!compatibility) return <NotYet profile={profile} />;
  const hasSongs = compatibility.both_love.length + compatibility.disagreements.length > 0;
  return (
    <section aria-label="Compatibility" className={cn("flex flex-col gap-8 rounded-3xl bg-card p-6 sm:p-8", !hasSongs && "@4xl/profile:hidden")}>
      <div className="flex flex-col items-center justify-between gap-x-6 gap-y-5 text-center @lg:flex-row @lg:text-left @4xl/profile:hidden">
        <div className="min-w-0 @lg:flex @lg:flex-wrap @lg:items-baseline @lg:gap-x-4">
          <p className="font-display text-7xl font-extrabold text-primary-text tabular-nums">{percent(compatibility.score)}</p>
          <p className="min-w-0 wrap-break-word text-muted-foreground">compatible with {user.username}</p>
        </div>
        <Link
          to={`${profilePath(user.username)}/compatibility`}
          replace
          preventScrollReset
          className={buttonVariants({ variant: "secondary" })}
        >
          Compare everything
        </Link>
      </div>
      {hasSongs && <Examples compatibility={compatibility} name={user.username} />}
    </section>
  );
}

function Examples({ compatibility: { both_love, disagreements }, name }: { compatibility: Compatibility; name: string }) {
  return (
    <div className={cn("grid grid-cols-1 gap-8 @4xl:gap-12", both_love.length > 0 && disagreements.length > 0 && "@lg:grid-cols-2")}>
      {both_love.length > 0 && <Songs title="You both love" songs={both_love} name={name} />}
      {disagreements.length > 0 && <Songs title="You disagree on" songs={disagreements} name={name} />}
    </div>
  );
}

/** In the preview of someone: two of each. */
export function FewSongs({ compatibility: { both_love, disagreements }, name }: { compatibility: Compatibility; name: string }) {
  return (
    <>
      {both_love.length > 0 && <Songs title="You both love" songs={both_love.slice(0, 2)} name={name} />}
      {disagreements.length > 0 && <Songs title="You disagree on" songs={disagreements.slice(0, 2)} name={name} />}
    </>
  );
}

/** At the right of a wide profile, on every tab: the two of us, the score, and what it means. It leads to the whole comparison. */
export function CompatibilityCard({ compatibility, person }: { compatibility: Compatibility; person: Person }) {
  const { data: me } = useMe();
  const { score, is_sure, nb_tracks } = compatibility;
  return (
    <section
      aria-label="Score"
      className="group relative hidden w-[25rem] shrink-0 rounded-3xl bg-card p-8 transition-colors hover:bg-elevated @4xl/profile:block @5xl/profile:w-[28rem]"
    >
      <div className="flex items-center justify-between gap-4">
        <p className="font-display text-7xl leading-none font-extrabold text-primary-text tabular-nums @5xl/profile:text-8xl">{percent(score)}</p>
        <div className="flex shrink-0 -space-x-4">
          {me && <Avatar person={me} className="size-16 ring-4 ring-card transition-shadow group-hover:ring-elevated" />}
          <Avatar person={person} className="size-16 ring-4 ring-card transition-shadow group-hover:ring-elevated" />
        </div>
      </div>
      <h2 className="mt-4 text-2xl">
        <Link to={`${profilePath(person.username)}/compatibility`} replace preventScrollReset data-tip="Compare everything" className="after:absolute after:inset-0 after:rounded-3xl">
          {verdict(score)}
          <ChevronRightIcon className="ml-1 inline size-5 text-muted-foreground transition group-hover:translate-x-1 group-hover:text-foreground" aria-hidden />
        </Link>
      </h2>
      <p className="mt-1.5 text-sm text-balance text-muted-foreground">
        {prediction(score)} {is_sure ? "From" : "An early guess, from"} <InCommon count={nb_tracks} />.
      </p>
    </section>
  );
}

function NotYet({ profile }: { profile: Profile }) {
  const first = profile.albums[0] ?? profile.playlists[0];
  if (!first || profile.relation === "self") return null;
  return (
    <section aria-label="Compatibility" className="flex flex-col items-center gap-5 rounded-3xl bg-card p-6 text-center sm:flex-row sm:p-8 sm:text-left">
      <Cover src={first.picture_med} className="size-20 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <h2 className="text-2xl">How compatible are you?</h2>
        <p className="mt-1 text-muted-foreground">
          Rank {first.title}, or anything else {profile.user.username} ranks, to find out.
        </p>
      </div>
      <Link to={`/playlists/${first.playlist_id}`} className={buttonVariants({ variant: "secondary" })}>
        See {first.title.length > 20 ? `the ${first.kind}` : first.title}
      </Link>
    </section>
  );
}

/** The whole comparison with someone, from the score to each song. */
export function ComparisonView({ comparison, person }: { comparison: Comparison; person: Person }) {
  const { tracks, rankings, both_love, only_i_love, only_they_love, neither_loves, disagreements } = comparison;
  const name = person.username;
  const byId = new Map(tracks.map((t) => [t.track.track_id, t]));
  const songs = (ids: number[]) => ids.flatMap((id) => byId.get(id) ?? []);
  const [ours] = songs(both_love);
  const [divides] = songs(disagreements);
  const start = ours ?? divides ?? tracks[0];
  const lists = [
    { title: "You both love", songs: songs(both_love) },
    { title: `You love, not ${name}`, songs: songs(only_i_love) },
    { title: `${name} loves, not you`, songs: songs(only_they_love) },
    { title: "Neither of you loves", songs: songs(neither_loves) },
  ].filter((list) => list.songs.length > 0);
  return (
    <div className="@container flex flex-col gap-14">
      <Score comparison={comparison} person={person} />
      {(ours || divides) && (
        // Alone, a song takes the whole width.
        <div className={cn("grid grid-cols-1 gap-4", ours && divides && "@2xl:grid-cols-2")}>
          {ours && <Highlight title="Your song" song={ours} name={name} />}
          {divides && <Highlight title="The song that divides you" song={divides} name={name} />}
        </div>
      )}
      {start && <TasteMap tracks={tracks} start={start} name={name} />}
      {lists.length > 0 && (
        <section aria-label="Song by song">
          <Heading title="Song by song">
            <Legend name={name} />
          </Heading>
          <div className="grid grid-cols-1 gap-x-12 gap-y-10 @2xl:grid-cols-2">
            {lists.map((list) => (
              <Songs key={list.title} {...list} name={name} limit={5} />
            ))}
          </div>
        </section>
      )}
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
const InCommon = ({ count }: { count: number }) => (
  <span className="relative">
    <HowWord to={`${HOW_PATH}#friends`}>{plural(count, "song")} in common</HowWord>
  </span>
);

/** Where the header has no room for the score. */
function Score({ comparison: { score, is_sure, tracks }, person }: { comparison: Comparison; person: Person }) {
  const { data: me } = useMe();
  return (
    <section aria-label="Score" className="flex flex-col items-center text-center @4xl/profile:hidden">
      <div className="flex -space-x-5">
        {me && <Avatar person={me} className="size-20 ring-4 ring-page sm:size-24" />}
        <Avatar person={person} className="size-20 ring-4 ring-page sm:size-24" />
      </div>
      <p className="mt-4 font-display text-8xl font-extrabold text-primary-text tabular-nums sm:text-9xl">{percent(score)}</p>
      <h2 className="mt-1 text-3xl">{verdict(score)}</h2>
      <p className="mt-3 text-balance text-muted-foreground">
        {prediction(score)} {is_sure ? "From" : "An early guess, from"} <InCommon count={tracks.length} />.
      </p>
    </section>
  );
}

function Highlight({ title, song, name }: { title: string; song: ComparedTrack; name: string }) {
  return (
    <section aria-label={title} className="flex items-center gap-5 rounded-3xl bg-card p-5 sm:gap-6 sm:p-6">
      <div className="w-28 shrink-0 sm:w-36">
        <PlayableCover track={song.track} />
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="font-sans text-sm font-semibold tracking-normal text-muted-foreground">{title}</h2>
        <p className="mt-1 line-clamp-2 font-display text-2xl leading-tight font-extrabold">{song.track.title}</p>
        <p className="truncate text-sm text-muted-foreground">{song.track.artist}</p>
        <div className="mt-4">
          <Places song={song} name={name} />
          <Gauge song={song} />
        </div>
      </div>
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
          {all ? "Show less" : `Show all ${songs.length}`}
        </button>
      )}
    </section>
  );
}

function Places({ song, name }: { song: ComparedTrack; name: string }) {
  return (
    <p className="truncate text-sm text-muted-foreground">
      You #{song.my_place}, {name} #{song.their_place} of {song.nb_compared}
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
        { who: "You", colour: MINE },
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
  const reach = 1.25 * Math.max(1.5, ...tracks.flatMap((t) => [Math.abs(t.my_love), Math.abs(t.their_love)]));
  const at = (love: number) => 50 + (50 * love) / reach;

  const nearest = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (100 * (event.clientX - box.left)) / box.width;
    const y = (100 * (box.bottom - event.clientY)) / box.height;
    const distance = (t: ComparedTrack) => Math.hypot(at(t.my_love) - x, at(t.their_love) - y);
    return tracks.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  };
  return (
    <section aria-label="Map of your tastes">
      <Heading title="Map of your tastes">
        <p className="text-sm text-balance text-muted-foreground">Each dot is a song. The closer to the dashed line, the more you agree on it.</p>
      </Heading>
      <div className="grid grid-cols-1 items-center gap-6 @2xl:grid-cols-[minmax(0,32rem)_minmax(0,1fr)] @2xl:gap-12">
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
            <Corner className="top-3 right-3 text-right">You both love</Corner>
            <Corner className="top-3 left-3">{name} loves</Corner>
            <Corner className="right-3 bottom-3 text-right">You love</Corner>
            <Corner className="bottom-3 left-3">Neither of you</Corner>
            {tracks.map((t) => (
              <span
                key={t.track.track_id}
                className={cn(
                  "absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-card transition-transform",
                  t === pointed ? "z-10 scale-175 bg-foreground" : t.my_love - t.their_love > 1 ? MINE : t.their_love - t.my_love > 1 ? THEIRS : "bg-muted-foreground",
                )}
                style={{ left: `${at(t.my_love)}%`, bottom: `${at(t.their_love)}%` }}
              />
            ))}
            <p className="absolute inset-x-0 top-full mt-2 text-center text-sm text-muted-foreground">How much you love it →</p>
            <p className="absolute top-0 right-full mr-2 flex h-full rotate-180 items-center justify-center overflow-hidden text-sm whitespace-nowrap text-muted-foreground [writing-mode:vertical-rl]">
              How much {name} loves it →
            </p>
          </div>
        </div>
        <div>
          <div className="flex items-center gap-5 @2xl:block">
            <div className="w-28 shrink-0 @2xl:w-56">
              <PlayableCover track={pointed.track} />
            </div>
            <div className="min-w-0 flex-1 @2xl:mt-4 @2xl:max-w-80">
              <p className="truncate font-display text-xl font-extrabold">{pointed.track.title}</p>
              <p className="truncate text-sm text-muted-foreground">{pointed.track.artist}</p>
              <Places song={pointed} name={name} />
              <Gauge song={pointed} />
            </div>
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
  return (
    <section aria-label="Album by album">
      <Heading title={rankings.some((r) => r.kind === "album") ? "Album by album" : "Playlist by playlist"} />
      <ul className="space-y-3">
        {rankings.map((r) => (
          <li key={r.their_playlist_id} className="relative flex items-center gap-4 rounded-2xl bg-card p-3 pr-5 transition-colors hover:bg-elevated sm:gap-5">
            <Cover src={thumbnail(r.picture_med)} className="size-16 shrink-0 rounded-xl sm:size-20" />
            <div className="min-w-0 flex-1">
              <Link to={`/playlists/${r.their_playlist_id}`} data-tip={r.title} className="block truncate font-semibold after:absolute after:inset-0 after:rounded-2xl">
                {r.title}
              </Link>
              {r.my_first.track_id === r.their_first.track_id ? (
                <p className="truncate text-sm text-muted-foreground">Same number one: {r.my_first.title}</p>
              ) : (
                <>
                  <Favourite colour={MINE}>You: {r.my_first.title}</Favourite>
                  <Favourite colour={THEIRS}>
                    {name}: {r.their_first.title}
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
