import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { DuelIcon } from "@/components/brand";
import { Cover } from "@/components/cover";
import { describe } from "@/components/final-invitation";
import { Halo } from "@/components/halo";
import { buttonVariants } from "@/components/ui/button";
import type { Playlist } from "@/lib/api";
import { cn } from "@/lib/cn";
import { challengersOf, invitationTo, isWaiting } from "@/lib/final";
import { finalQuery } from "@/lib/queries";
import { coverUrl } from "@/lib/sample-duels";
import { albumOfTheWeek } from "@/lib/weekly-album";

interface Item { label: string; title: string; detail: string; covers: string[]; to: string; button: string }
const different = (all: (string | null)[]) => [...new Set(all.filter((p) => p !== null))].slice(0, 5);

export function LeadOption({ option, playlists, started }: { option: string; playlists: Playlist[]; started: Playlist[] }) {
  const { data: final } = useQuery(finalQuery);
  if (!final) return null;
  const below = started.slice(0, 6);
  const others = playlists.filter((p) => p.nb_tracks >= 2 && p.nb_comparisons > 0 && !below.includes(p));
  const mix: Item = { label: "Your mix", title: "Your mix", detail: "Duels from all your music", to: "/mix", button: "Start", covers: different([...others, ...below].map((p) => p.picture_big)) };
  const album = albumOfTheWeek();
  const week: Item = { label: "Album of the week", title: album.title, detail: `${album.artist}, until Sunday`, to: `/albums/${album.id}`, button: "Rank it", covers: [coverUrl(album, 500)] };
  const waiting = isWaiting(final);
  const challengers = challengersOf(final);
  const theFinal: Item = {
    label: "The final", title: challengers.length > 0 ? "New challengers" : "The final", detail: describe(final), to: "/final",
    button: challengers.length > 0 ? "Play" : invitationTo(final), covers: different((challengers.length > 0 ? challengers : final.finalists).map((f) => f.track.cover_url)),
  };
  const isFinalFirst = waiting && !final.is_decided;
  const hero = isFinalFirst ? theFinal : mix;
  const items = isFinalFirst ? [mix, week] : waiting ? [theFinal, week] : [week];
  if (option === "2") return <Panel hero={hero} items={items} />;
  if (option === "3") return <Posters hero={hero} items={items} />;
  return <Band hero={hero} items={items} />;
}

const Go = ({ item, className, variant = "primary", size = "lg", text }: { item: Item; className?: string; variant?: "primary" | "light" | "secondary"; size?: "sm" | "md" | "lg"; text?: string }) => (
  <Link to={item.to} className={cn(buttonVariants({ variant, size }), className)}><DuelIcon className={size === "sm" ? "size-5 max-sm:hidden" : "size-6"} /> {text ?? item.button}</Link>
);

const Colours = ({ covers }: { covers: string[] }) => (
  <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden>
    <Halo src={covers[0]} opacity={0.65} side="right" className="saturate-150" />
    <Halo src={covers[1]} opacity={0.6} side="left" className="saturate-150" />
  </div>
);

/** Spread on both sides of the first one. */
function Fan({ covers, className, size }: { covers: string[]; className?: string; size: string }) {
  const order = covers.length >= 5 ? [3, 1, 0, 2, 4] : covers.length >= 3 ? [1, 0, 2] : covers.map((_, i) => i);
  const middle = (order.length - 1) / 2;
  return (
    <div className={cn("flex items-center justify-center", className)} aria-hidden>
      {order.map((n, i) => {
        const away = Math.abs(i - middle);
        return (
          <div key={covers[n]} className="shrink-0 not-first:-ml-[var(--lap)]" style={{ zIndex: 5 - away, transform: `scale(${1 - away * 0.16})` }}>
            <Cover src={covers[n]!} className={cn("shadow-2xl", size)} />
          </div>
        );
      })}
    </div>
  );
}

const HeroText = ({ hero, className }: { hero: Item; className?: string }) => (
  <div className={cn("max-sm:text-center", className)}>
    <h2 className="text-4xl sm:text-6xl">{hero.title}</h2>
    <p className="mt-2 text-pretty text-foreground/75">{hero.detail}</p>
    <Go item={hero} className="mt-5 max-sm:w-full sm:mt-6" />
  </div>
);

function Row({ item, className }: { item: Item; className?: string }) {
  return (
    <article aria-label={item.label} className={cn("flex items-center gap-3 sm:gap-4", className)}>
      <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden>
        <Halo src={item.covers[0]} opacity={0.5} className="saturate-150" />
      </div>
      <Cover src={item.covers[0] ?? null} className="size-14 rounded-xl shadow-xl sm:size-18" />
      <div className="min-w-0 flex-1">
        {item.title !== item.label && <p className="truncate text-sm font-semibold text-foreground/75">{item.label}</p>}
        <h3 className="line-clamp-2 text-lg leading-tight sm:text-2xl">{item.title}</h3>
        {item.title === item.label && <p className="truncate text-sm text-foreground/75">{item.detail}</p>}
      </div>
      <Go item={item} size="sm" variant="light" className="sm:h-10 sm:px-5 sm:text-sm" />
    </article>
  );
}

/** 1: the first thing across the page, then slim lines. */
function Band({ hero, items }: { hero: Item; items: Item[] }) {
  return (
    <div className="mb-9">
      <section className="relative isolate flex items-center gap-6 overflow-hidden rounded-3xl bg-card p-5 max-sm:flex-col-reverse max-sm:pt-7 sm:h-76 sm:p-10">
        <Colours covers={hero.covers} />
        <HeroText hero={hero} className="w-full shrink-0 sm:w-84" />
        <Fan covers={hero.covers} size="size-32 sm:size-52" className="[--lap:3.75rem] max-w-full flex-1 sm:[--lap:5.75rem]" />
      </section>
      <div className={cn("mt-3 grid grid-cols-1 gap-3", items.length > 1 && "xl:grid-cols-2")}>
        {items.map((item) => <Row key={item.label} item={item} className="relative isolate min-w-0 overflow-hidden rounded-2xl bg-card p-3 sm:p-4 sm:pr-5" />)}
      </div>
    </div>
  );
}

/** 2: one panel, the first thing in it, the others as a short list on its side. */
function Panel({ hero, items }: { hero: Item; items: Item[] }) {
  return (
    <section className="relative isolate mb-9 flex items-stretch overflow-hidden rounded-3xl bg-card max-xl:flex-col xl:h-80">
      <Colours covers={hero.covers} />
      <div className="flex min-w-0 flex-1 items-center gap-6 p-5 max-sm:flex-col-reverse max-sm:pt-7 sm:p-10">
        <HeroText hero={hero} className="w-full shrink-0 sm:w-60 [&_h2]:sm:text-5xl" />
        <Fan covers={hero.covers.slice(0, 3)} size="size-34 sm:size-46" className="[--lap:3.75rem] flex-1 sm:[--lap:6rem]" />
      </div>
      <div className="flex flex-col justify-center divide-y divide-foreground/10 bg-page/45 px-4 sm:px-6 xl:w-96">
        {items.map((item) => (
          <article key={item.label} className="flex items-center gap-4 py-4 xl:py-5">
            <Cover src={item.covers[0] ?? null} className="size-14 rounded-xl xl:size-20" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground/75">{item.label}</p>
              <h3 className="line-clamp-2 text-lg leading-tight sm:text-xl">{item.title === item.label ? item.detail : item.title}</h3>
              <Go item={item} size="sm" variant="light" className="mt-2.5 max-xl:hidden" />
            </div>
            <Go item={item} size="sm" variant="light" className="xl:hidden" />
          </article>
        ))}
      </div>
    </section>
  );
}

/** 3: the first thing large, the others as posters, their cover filling them. */
function Posters({ hero, items }: { hero: Item; items: Item[] }) {
  return (
    <div className="mb-9 flex gap-3 max-xl:flex-col sm:gap-4">
      <section className="relative isolate flex min-w-0 flex-1 items-center gap-6 overflow-hidden rounded-3xl bg-card p-5 max-sm:flex-col-reverse max-sm:pt-7 sm:p-10 xl:h-84">
        <Colours covers={hero.covers} />
        <HeroText hero={hero} className={cn("w-full shrink-0 sm:w-72", items.length > 1 && "xl:w-56 [&_h2]:xl:text-5xl")} />
        <Fan covers={hero.covers.slice(0, items.length > 1 ? 3 : 5)} size={cn("size-34 sm:size-48", items.length > 1 && "xl:size-40")} className={cn("[--lap:3.75rem] flex-1 sm:[--lap:7.5rem]", items.length > 1 && "xl:[--lap:6.75rem]")} />
      </section>
      <div className={cn("grid gap-3 sm:gap-4 xl:flex", items.length > 1 && "grid-cols-2")}>
        {items.map((item) => (
          <article key={item.label} className={cn("relative isolate flex flex-col justify-end overflow-hidden rounded-3xl bg-card p-4 xl:h-84 xl:w-58", items.length > 1 ? "aspect-[3/4] sm:max-xl:aspect-[2/1]" : "aspect-[2/1] sm:max-xl:aspect-[4/1]", "xl:aspect-auto")}>
            <img src={item.covers[0]} alt="" className={cn("absolute inset-x-0 top-0 -z-20 w-full object-cover", items.length > 1 ? "aspect-square sm:max-xl:h-full" : "h-full xl:aspect-square xl:h-auto")} />
            <div className="absolute inset-0 -z-10 bg-linear-to-t from-card from-25% via-card/85 via-45% to-transparent to-80%" />
            <p className="text-sm font-semibold text-foreground/85">{item.label}</p>
            <h3 className="line-clamp-2 text-xl leading-tight sm:text-2xl">{item.title === item.label ? item.detail : item.title}</h3>
            <Go item={item} size="sm" variant="light" className="mt-3 self-start" />
          </article>
        ))}
      </div>
    </div>
  );
}
